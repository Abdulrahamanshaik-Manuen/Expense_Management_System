import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import expenseRoutes from './routes/admin/expenseRoutes.js';
import expenseCategoryRoutes from './routes/admin/expenseCategoryRoutes.js';
import vendorRoutes from './routes/admin/vendorRoutes.js';
import purchaseRequestRoutes from './routes/admin/purchaseRequestRoutes.js';
import purchaseOrderRoutes from './routes/admin/purchaseOrderRoutes.js';
import purchaseEntryRoutes from './routes/admin/purchaseEntryRoutes.js';
import productRoutes from './routes/admin/productRoutes.js';
import invoiceRoutes from './routes/admin/invoiceRoutes.js';
import customerRoutes from './routes/admin/customerRoutes.js';
import settingRoutes from './routes/admin/settingRoutes.js';
import accountingRoutes from './routes/admin/accountingRoutes.js';
import superAdminRoutes from './superAdmin/superAdminRoutes.js';


// Load environment variables once before database initialization
dotenv.config({ override: true });

const app = express();

// Middleware
app.use(cors());
app.use(express.json()); // Parse JSON bodies

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/expense-categories', expenseCategoryRoutes);
app.use('/api/vendors', vendorRoutes);
app.use('/api/purchase-requests', purchaseRequestRoutes);
app.use('/api/purchase-orders', purchaseOrderRoutes);
app.use('/api/purchase-entries', purchaseEntryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/settings', settingRoutes);
app.use('/api/accounting', accountingRoutes);
app.use('/api/super-admin', superAdminRoutes);


app.get('/', (req, res) => {
  res.send('API is running...');
});

// Error handling middleware (basic)
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || (res.statusCode === 200 ? 500 : res.statusCode);
  res.status(statusCode);
  res.json({
    message: err.message,
    stack: process.env.NODE_ENV === 'production' ? null : err.stack,
  });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    if (mongoose.connection.readyState !== 1) {
      throw new Error('Refusing to start HTTP server while MongoDB is disconnected.');
    }

    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

    const shutdown = async (signal) => {
      console.log(`${signal} received. Shutting down gracefully...`);
      server.close(async () => {
        await mongoose.connection.close();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error(`Server startup aborted: ${error.message}`);
    process.exit(1);
  }
};

startServer();
