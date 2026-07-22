/**
 * Enterprise AI Service for Expense Management System
 * Supports OpenRouter API with multi-model support
 */

import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

// Default model configuration
const DEFAULT_MODEL = process.env.AI_MODEL || 'anthropic/claude-3-haiku';
const FALLBACK_MODEL = 'deepseek/deepseek-chat-v3';
const MAX_TOKENS = parseInt(process.env.AI_MAX_TOKENS) || 2048;
const TIMEOUT = parseInt(process.env.AI_TIMEOUT) || 30000;
const MAX_RETRIES = parseInt(process.env.AI_MAX_RETRIES) || 3;
const RETRY_DELAY = parseInt(process.env.AI_RETRY_DELAY) || 1000;

// Rate limiting
const RATE_LIMIT_WINDOW = parseInt(process.env.AI_RATE_LIMIT_WINDOW) || 60000;
const MAX_REQUESTS_PER_WINDOW = parseInt(process.env.AI_MAX_REQUESTS) || 60;

class AiService {
  constructor() {
    this.client = null;
    this.requestLog = [];
    this.usageStats = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      totalTokens: 0,
    };
    this.initClient();
  }

  initClient() {
    this.client = new OpenAI({
      apiKey: process.env.OPENROUTER_API_KEY,
      baseURL: 'https://openrouter.ai/api/v1',
      timeout: TIMEOUT,
      maxRetries: 0, // We handle retries manually
    });
  }

  // Get rate limit status
  getRateLimitStatus() {
    const now = Date.now();
    const windowStart = now - RATE_LIMIT_WINDOW;
    
    // Clean old requests
    this.requestLog = this.requestLog.filter(timestamp => timestamp > windowStart);
    
    return {
      requestsInWindow: this.requestLog.length,
      maxRequests: MAX_REQUESTS_PER_WINDOW,
      remainingRequests: MAX_REQUESTS_PER_WINDOW - this.requestLog.length,
      resetIn: this.requestLog.length > 0 
        ? Math.max(0, RATE_LIMIT_WINDOW - (now - this.requestLog[0])) 
        : 0,
    };
  }

  // Check rate limit
  checkRateLimit() {
    const status = this.getRateLimitStatus();
    if (status.remainingRequests <= 0) {
      throw new Error(`Rate limit exceeded. Retry in ${Math.ceil(status.resetIn / 1000)} seconds.`);
    }
  }

  // Sleep utility for retries
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Log request
  logRequest(model, promptLength, success, error = null) {
    const log = {
      timestamp: new Date().toISOString(),
      model,
      promptLength,
      success,
      error: error?.message || null,
    };
    
    this.requestLog.push(Date.now());
    this.usageStats.totalRequests++;
    
    if (success) {
      this.usageStats.successfulRequests++;
    } else {
      this.usageStats.failedRequests++;
    }
    
    console.log(`[AI Request] ${JSON.stringify(log)}`);
    return log;
  }

  // Generate text with retry logic
  async generateText(prompt, options = {}) {
    const {
      systemPrompt = null,
      model = DEFAULT_MODEL,
      temperature = 0.3,
      maxTokens = MAX_TOKENS,
      retryCount = 0,
    } = options;

    this.checkRateLimit();

    const messages = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    try {
      const completion = await this.client.chat.completions.create({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
      });

      const response = completion.choices[0]?.message?.content || '';
      const usage = completion.usage;
      
      if (usage) {
        this.usageStats.totalTokens += usage.total_tokens || 0;
      }

      this.logRequest(model, prompt.length, true);
      
      return {
        success: true,
        data: response,
        usage,
        model,
      };
    } catch (error) {
      this.logRequest(model, prompt.length, false, error);

      // Retry logic
      if (retryCount < MAX_RETRIES && this.shouldRetry(error)) {
        console.log(`Retrying request (${retryCount + 1}/${MAX_RETRIES})...`);
        await this.sleep(RETRY_DELAY * (retryCount + 1));
        return this.generateText(prompt, { ...options, retryCount: retryCount + 1 });
      }

      // Try fallback model
      if (model === DEFAULT_MODEL && retryCount === 0) {
        console.log('Trying fallback model...');
        return this.generateText(prompt, { ...options, model: FALLBACK_MODEL, retryCount: 0 });
      }

      throw new Error(`AI request failed: ${error.message}`);
    }
  }

  // Determine if error should trigger retry
  shouldRetry(error) {
    const retryableErrors = [
      'rate_limit',
      'timeout',
      '503',
      '502',
      '429',
      '500',
      'network',
    ];
    
    const errorStr = `${error.status || ''} ${error.message || ''}`.toLowerCase();
    return retryableErrors.some(e => errorStr.includes(e));
  }

  // Generate JSON response
  async generateJSON(prompt, options = {}) {
    const {
      systemPrompt = null,
      jsonSchema = null,
      temperature = 0.2,
      ...rest
    } = options;

    let enhancedPrompt = prompt;
    if (jsonSchema) {
      enhancedPrompt += `\n\nIMPORTANT: Your response MUST be valid JSON matching this schema:\n${JSON.stringify(jsonSchema, null, 2)}`;
    }

    const result = await this.generateText(enhancedPrompt, {
      systemPrompt,
      temperature,
      ...rest,
    });

    return {
      ...result,
      parsedData: this.parseJSONResponse(result.data),
    };
  }

  // Parse JSON from response
  parseJSONResponse(response) {
    if (!response) return null;
    
    try {
      // Try direct parse
      return JSON.parse(response);
    } catch {
      // Try extracting from markdown code blocks
      const jsonMatch = response.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        try {
          return JSON.parse(jsonMatch[1].trim());
        } catch {
          // Continue to fallback
        }
      }

      // Try finding JSON object
      const objectMatch = response.match(/\{[\s\S]*\}/);
      if (objectMatch) {
        try {
          return JSON.parse(objectMatch[0]);
        } catch {
          // Continue to fallback
        }
      }
    }
    return null;
  }

  // Streaming support (for future)
  async *generateStream(prompt, options = {}) {
    const { systemPrompt = null, model = DEFAULT_MODEL } = options;

    const messages = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const stream = await this.client.chat.completions.create({
      model,
      messages,
      stream: true,
    });

    for await (const chunk of stream) {
      yield chunk.choices[0]?.delta?.content || '';
    }
  }

  // Get usage statistics
  getUsageStats() {
    return {
      ...this.usageStats,
      rateLimitStatus: this.getRateLimitStatus(),
    };
  }

  // Reset statistics
  resetStats() {
    this.usageStats = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      totalTokens: 0,
    };
    this.requestLog = [];
  }

  // Set API key (for key rotation)
  setAPIKey(apiKey) {
    this.client = new OpenAI({
      apiKey,
      baseURL: 'https://openrouter.ai/api/v1',
      timeout: TIMEOUT,
    });
  }
}

// Singleton instance
const aiService = new AiService();

export default aiService;
export { AiService };
