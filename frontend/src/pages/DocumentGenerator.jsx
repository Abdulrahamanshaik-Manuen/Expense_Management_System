/**
 * Document Generator Page
 * AI-powered quotation and invoice creation
 */

import React from 'react';
import DocumentAssistant from '../components/ai/DocumentAssistant';
import { useNavigate } from 'react-router-dom';

const DocumentGenerator = () => {
  const navigate = useNavigate();

  const handleDocumentGenerated = (document, type) => {
    // In a full implementation, this would navigate to the appropriate form
    // with the generated document pre-filled
    console.log('Document generated:', type, document);
  };

  return (
    <div className="h-[calc(100vh-4rem)]">
      <DocumentAssistant 
        onDocumentGenerated={handleDocumentGenerated}
        initialType="quotation"
      />
    </div>
  );
};

export default DocumentGenerator;
