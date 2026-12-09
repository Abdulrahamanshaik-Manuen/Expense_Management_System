import express from 'express';
import {
  createVendor,
  getVendors,
  getVendorById,
  getVendorDetails,
  updateVendor,
  deleteVendor,
} from '../controllers/vendorController.js';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';
import { upload } from '../middlewares/uploadMiddleware.js';

const router = express.Router();

const vendorUpload = upload.fields([
  { name: 'gstCertificate', maxCount: 1 },
  { name: 'panCard', maxCount: 1 },
  { name: 'incorporationProof', maxCount: 1 },
  { name: 'msmeCertificate', maxCount: 1 },
]);

router.route('/')
  .post(protect, authorizeRoles('admin'), vendorUpload, createVendor)
  .get(protect, getVendors);

router.get('/:id/details', protect, getVendorDetails);

router.route('/:id')
  .get(protect, getVendorById)
  .put(protect, authorizeRoles('admin'), vendorUpload, updateVendor)
  .delete(protect, authorizeRoles('admin'), deleteVendor);

export default router;
