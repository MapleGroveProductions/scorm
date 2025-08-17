import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { CheckCircle, Download, Eye, FileText, Clock, Users } from "lucide-react";

interface ConversionData {
  status: 'processing' | 'completed' | 'error';
  progress: number;
  slideCount?: number;
  fileSize: number;
}

interface CompletionMessageProps {
  conversionId: string;
  selectedFile: File | null;
}

export function CompletionMessage({ conversionId, selectedFile }: CompletionMessageProps) {
  const { data: conversion } = useQuery<ConversionData>({
    queryKey: ['/api/conversion', conversionId],
    refetchInterval: false, // No need to poll for completed conversions
    enabled: !!conversionId
  });

  // Only show completion message when conversion is actually completed
  if (!conversion || conversion.status !== 'completed') {
    return null;
  }

  const handleDownload = () => {
    window.open(`/api/download/${conversionId}`, '_blank');
  };

  const handlePreview = () => {
    window.open(`/api/preview/${conversionId}`, '_blank');
  };

  return (
    <div className="lg:col-span-2 mt-8">
      <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-xl p-8 text-center">
        {/* Success Icon */}
        <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle className="w-8 h-8 text-white" />
        </div>

        {/* Success Message */}
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          SCORM Package Ready!
        </h2>
        <p className="text-gray-600 mb-6">
          Your PowerPoint presentation has been successfully converted to a SCORM 1.2 compliant learning package.
        </p>

        {/* Package Details */}
        <div className="bg-white rounded-lg p-4 mb-6 border border-gray-100">
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div className="flex items-center justify-center space-x-2">
              <FileText className="w-4 h-4 text-gray-400" />
              <span className="text-gray-700">{selectedFile?.name || 'PowerPoint File'}</span>
            </div>
            <div className="flex items-center justify-center space-x-2">
              <Clock className="w-4 h-4 text-gray-400" />
              <span className="text-gray-700">{conversion.slideCount || 0} slides</span>
            </div>
            <div className="flex items-center justify-center space-x-2">
              <Users className="w-4 h-4 text-gray-400" />
              <span className="text-gray-700">LMS Ready</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button 
            onClick={handleDownload}
            size="lg"
            className="bg-primary hover:bg-primary/90 text-white px-8 py-3 text-base font-semibold"
            data-testid="button-download-scorm"
          >
            <Download className="w-5 h-5 mr-2" />
            Download SCORM Package
          </Button>
          
          <Button 
            variant="outline"
            onClick={handlePreview}
            size="lg"
            className="border-gray-300 text-gray-700 hover:bg-gray-50 px-8 py-3 text-base"
            data-testid="button-preview-course"
          >
            <Eye className="w-5 h-5 mr-2" />
            Preview Course
          </Button>
        </div>

        {/* Instructions */}
        <div className="mt-6 text-sm text-gray-600">
          <p>Upload the downloaded package to your LMS to deploy the interactive training course.</p>
        </div>
      </div>
    </div>
  );
}