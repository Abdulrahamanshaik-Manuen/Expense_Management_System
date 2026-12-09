import express from 'express';
import {
  createCategory,
  getCategories,
  updateCategory,
  deleteCategory,
} from '../../controllers/admin/expenseCategoryController.js';
import { protect, authorizePermission } from '../../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/')
  .post(protect, authorizePermission('expenses', 'create'), createCategory)
  .get(protect, authorizePermission('expenses', 'view'), getCategories);

router.route('/:id')
  .put(protect, authorizePermission('expenses', 'edit'), updateCategory)
  .delete(protect, authorizePermission('expenses', 'delete'), deleteCategory);

export default router;
