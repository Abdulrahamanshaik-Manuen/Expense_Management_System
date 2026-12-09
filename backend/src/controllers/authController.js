import crypto from 'node:crypto';
import User from '../models/User.js';
import jwt from 'jsonwebtoken';
import { sendEmail } from '../utils/sendEmail.js';
import { ROLES, resolveEffectivePermissions } from '../superAdmin/permissions.js';

const formatAuthUserPayload = (user, includeToken = false) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  permissions: resolveEffectivePermissions(user),
  allowedCompanies: Array.isArray(user.allowedCompanies)
    ? user.allowedCompanies.map((c) => String(c._id || c))
    : [],
  ...(includeToken ? { token: generateToken(user._id) } : {}),
});

const escapeRegex = (val) => val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const generateToken = (id) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured in environment variables.');
  }
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d',
  });
};

export const registerUser = async (req, res) => {
  const { name, email, password, role } = req.body;

  try {
    const userExists = await User.findOne({ email });

    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Default to admin for all public registered accounts
    const userRole = ROLES.ADMIN;

    const user = await User.create({
      name,
      email,
      password,
      role: userRole,
    });

    if (user) {
      res.status(201).json(formatAuthUserPayload(user, true));
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const loginUser = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });

    if (user && (await user.matchPassword(password))) {
      if (!user.isActive) {
        return res.status(401).json({ message: 'Account is deactivated' });
      }

      res.json(formatAuthUserPayload(user, true));
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (user) {
      res.json(formatAuthUserPayload(user, false));
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const forgotPassword = async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  if (!email) {
    return res.status(400).json({ message: 'Please enter your account email address.' });
  }

  let user;
  try {
    user = await User.findOne({
      email: new RegExp(`^${escapeRegex(email)}$`, 'i'),
    });

    if (!user) {
      return res.status(404).json({ message: 'No user account found with that email address.' });
    }

    if (!user.isActive) {
      return res.status(401).json({ message: 'Account is deactivated' });
    }

    const clientBaseUrl = (process.env.CLIENT_URL || req.get('origin') || '').trim().replace(/\/$/, '');
    if (!clientBaseUrl) {
      return res.status(500).json({ message: 'CLIENT_URL is not configured for password reset links.' });
    }

    const resetToken = user.getResetPasswordToken();
    await user.save({ validateBeforeSave: false });

    const resetUrl = `${clientBaseUrl}/reset-password/${resetToken}`;
    const textMessage = [
      'You requested a password reset for your Expense Management System account.',
      '',
      'Reset your password using this link (valid for 15 minutes):',
      resetUrl,
      '',
      'If you did not request this, you can safely ignore this email.',
    ].join('\n');

    const htmlMessage = `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1e293b;">
        <h2 style="color: #1d4ed8;">Password Reset Request</h2>
        <p>You requested a password reset for your <strong>Expense Management System</strong> account.</p>
        <p>Click the button below to choose a new password. This link expires in <strong>15 minutes</strong>.</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background-color: #2563eb; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
            Reset Password
          </a>
        </p>
        <p style="font-size: 12px; color: #64748b;">Or copy and paste this link into your browser:<br />${resetUrl}</p>
        <p style="font-size: 12px; color: #64748b;">If you did not request this, please ignore this email.</p>
      </div>
    `;

    await sendEmail({
      to: user.email,
      subject: 'Password Reset Request - Expense Management System',
      text: textMessage,
      html: htmlMessage,
    });

    res.json({ message: `Password reset link sent to ${user.email}. Please check your inbox.` });
  } catch (error) {
    if (user) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save({ validateBeforeSave: false }).catch(() => {});
    }
    res.status(error.statusCode || 500).json({ message: error.message || 'Failed to send reset email.' });
  }
};

export const resetPassword = async (req, res) => {
  const token = typeof req.params?.token === 'string' ? req.params.token.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!token) {
    return res.status(400).json({ message: 'Reset token is required.' });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
  }

  try {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired password reset token.' });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    res.json({ message: 'Password reset successful. You can now log in with your new password.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
