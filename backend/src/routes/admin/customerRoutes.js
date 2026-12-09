import express from 'express';
import {
  createCustomer,
  getCustomers,
  getCustomerById,
  getCustomerDetails,
  updateCustomer,
  deleteCustomer,
} from '../../controllers/admin/customerController.js';
import { protect, authorizePermission } from '../../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/')
  .post(protect, authorizePermission('sales', 'create'), createCustomer)
  .get(protect, authorizePermission('sales', 'view'), getCustomers);

router.get('/:id/details', protect, authorizePermission('sales', 'view'), getCustomerDetails);

router.route('/:id')
  .get(protect, authorizePermission('sales', 'view'), getCustomerById)
  .put(protect, authorizePermission('sales', 'edit'), updateCustomer)
  .delete(protect, authorizePermission('sales', 'delete'), deleteCustomer);

export default router;
