import express from 'express';
import {
  createVendor,
  getVendors,
  getVendorById,
  getVendorDetails,
  updateVendor,
  deleteVendor,
} from '../../controllers/admin/vendorController.js';
import { protect, authorizePermission } from '../../middlewares/authMiddleware.js';
import { upload } from '../../middlewares/uploadMiddleware.js';

const router = express.Router();

const vendorUpload = upload.fields([
  { name: 'gstCertificate', maxCount: 1 },
  { name: 'panCard', maxCount: 1 },
  { name: 'incorporationProof', maxCount: 1 },
  { name: 'msmeCertificate', maxCount: 1 },
]);

router.route('/')
  .post(protect, authorizePermission('vendors', 'create'), vendorUpload, createVendor)
  .get(protect, authorizePermission('vendors', 'view'), getVendors);

router.get('/:id/details', protect, authorizePermission('vendors', 'view'), getVendorDetails);

router.route('/:id')
  .get(protect, authorizePermission('vendors', 'view'), getVendorById)
  .put(protect, authorizePermission('vendors', 'edit'), vendorUpload, updateVendor)
  .delete(protect, authorizePermission('vendors', 'delete'), deleteVendor);

export default router;
