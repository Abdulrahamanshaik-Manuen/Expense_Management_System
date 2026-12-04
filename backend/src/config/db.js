import mongoose from 'mongoose';
import { setTimeout as sleep } from 'node:timers/promises';

const DEFAULT_MAX_RETRIES = 5;
const DEFAULT_BASE_DELAY_MS = 2000;
const DEFAULT_MAX_DELAY_MS = 16000;
const DNS_ERROR_CODES = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ETIMEOUT', 'ESERVFAIL', 'EREFUSED']);
const DNS_SYSCALLS = new Set(['querySrv', 'queryTxt', 'getaddrinfo']);

let listenersRegistered = false;

/**
 * Validate MONGO_URI format without logging sensitive credentials.
 */
export const validateMongoUri = (uri) => {
  if (!uri || typeof uri !== 'string' || !uri.trim()) {
    const err = new Error('MONGO_URI is missing or empty in environment configuration (.env).');
    err.nonRetryable = true;
    throw err;
  }

  const trimmed = uri.trim();
  const schemeMatch = trimmed.match(/^(mongodb(?:\+srv)?):\/\/(.+)$/);
  if (!schemeMatch) {
    const err = new Error('MONGO_URI must start with "mongodb://" or "mongodb+srv://" and include a host.');
    err.nonRetryable = true;
    throw err;
  }

  if (/\s/.test(trimmed)) {
    const err = new Error('MONGO_URI must not contain whitespace. Verify the connection string in .env.');
    err.nonRetryable = true;
    throw err;
  }

  const authorityAndRest = schemeMatch[2].split(/[/?]/)[0];
  const hostsPart = authorityAndRest.includes('@')
    ? authorityAndRest.slice(authorityAndRest.lastIndexOf('@') + 1)
    : authorityAndRest;

  if (!hostsPart || hostsPart.split(',').some((host) => !host.trim())) {
    const err = new Error('MONGO_URI has invalid host syntax. Verify the connection string in .env.');
    err.nonRetryable = true;
    throw err;
  }

  return trimmed;
};

/**
 * Classify Mongoose/MongoDB connection failures into clear diagnostic categories.
 */
export const classifyMongoError = (error) => {
  const message = error?.message || 'Unknown database error';
  const code = error?.code;
  const syscall = error?.syscall;

  if (error?.nonRetryable) {
    return {
      category: 'CONFIGURATION',
      message,
      retryable: false,
    };
  }

  if (
    code === 18 ||
    code === 8000 ||
    error?.codeName === 'AuthenticationFailed' ||
    /auth(entication)?\s*failed|bad auth/i.test(message)
  ) {
    return {
      category: 'AUTHENTICATION',
      message: `MongoDB authentication failed (${message}). Check username, password, and authSource in MONGO_URI.`,
      retryable: false,
    };
  }

  const serverErrors = error?.reason?.servers
    ? [...error.reason.servers.values()].map((s) => s?.error).filter(Boolean)
    : [];
  const nestedMessages = serverErrors.map((e) => e.message).join('; ');
  const combinedMessage = nestedMessages ? `${message} [${nestedMessages}]` : message;

  const isDnsSyscall =
    DNS_SYSCALLS.has(syscall) ||
    /querySrv|queryTxt|getaddrinfo/i.test(combinedMessage) ||
    serverErrors.some((e) => DNS_SYSCALLS.has(e.syscall) || DNS_ERROR_CODES.has(e.code));
  if (isDnsSyscall || DNS_ERROR_CODES.has(code)) {
    return {
      category: 'DNS_RESOLUTION',
      message: `MongoDB DNS resolution failed (${combinedMessage}). Check OS DNS settings or use a standard mongodb:// connection string in .env.`,
      retryable: true,
    };
  }

  if (
    error?.name === 'MongooseServerSelectionError' ||
    error?.name === 'MongoServerSelectionError' ||
    error?.name === 'MongoNetworkError' ||
    error?.name === 'MongoNetworkTimeoutError' ||
    /ECONNREFUSED|ETIMEDOUT|ECONNRESET|EHOSTUNREACH|ENETUNREACH|TLS|SSL|timed out/i.test(combinedMessage)
  ) {
    return {
      category: 'NETWORK',
      message: `MongoDB network connection failed (${combinedMessage}). Verify internet access, firewall rules, and Atlas IP access list.`,
      retryable: true,
    };
  }

  return {
    category: 'UNKNOWN',
    message: `MongoDB connection failed (${message}).`,
    retryable: true,
  };
};

const registerConnectionListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('error', (err) => {
    console.error(`MongoDB runtime error: ${err.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected.');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('MongoDB reconnected.');
  });
};

/**
 * Connect to MongoDB with URI validation, exponential backoff retries,
 * and strict readyState verification.
 */
const connectDB = async ({
  maxRetries = DEFAULT_MAX_RETRIES,
  baseDelayMs = DEFAULT_BASE_DELAY_MS,
  maxDelayMs = DEFAULT_MAX_DELAY_MS,
} = {}) => {
  const mongoUri = validateMongoUri(process.env.MONGO_URI);
  registerConnectionListeners();

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const conn = await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
      });

      if (conn.connection.readyState !== 1) {
        throw new Error(`Unexpected MongoDB readyState (${conn.connection.readyState}); expected connected (1).`);
      }

      console.log(`MongoDB Connected Successfully (Database: ${conn.connection.name})`);
      return conn;
    } catch (error) {
      const { category, message, retryable } = classifyMongoError(error);
      console.error(`[MongoDB Attempt ${attempt}/${maxRetries}] [${category}] ${message}`);

      if (!retryable || attempt === maxRetries) {
        const finalError = new Error(message, { cause: error });
        finalError.category = category;
        throw finalError;
      }

      const exponentialDelay = Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs);
      const jitter = Math.floor(Math.random() * 250);
      const waitMs = exponentialDelay + jitter;
      console.warn(`Retrying MongoDB connection in ${waitMs}ms...`);
      await sleep(waitMs);
    }
  }
};

export default connectDB;
