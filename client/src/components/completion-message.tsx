import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { CheckCircle, Download, Package, RotateCcw } from "lucide-react";

interface ConversionData {
  status: 'processing' | 'completed' | 'error';
  progress: number;
  slideCount?: number;
  fileSize: number;
  fileName?: string;
  outputPath?: string;
}

interface CompletionMessageProps {
  conversionId: string;
  selectedFile: File | null;
  onConversionComplete?: () => void;
}

export function CompletionMessage({ conversionId, selectedFile, onConversionComplete }: CompletionMessageProps) {
  const { data: conversion } = useQuery<ConversionData>({
    queryKey: ['/api/conversion', conversionId],
    refetchInterval: false, // No need to poll for completed conversions
    enabled: !!conversionId
  });

  // Handle conversion completion
  if (conversion?.status === 'completed' && onConversionComplete) {
    onConversionComplete();
  }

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

  const fileName = selectedFile?.name?.replace('.pptx', '_scorm.zip') || 'scorm_package.zip';
  
  return (
    <div className="lg:col-span-2 mt-8">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="text-center py-8">
          <div className="w-20 h-20 bg-secondary rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-white" />
          </div>
          <h3 className="text-2xl font-semibold text-gray-900 mb-2">Conversion Complete!</h3>
          <p className="text-gray-600 mb-6">Your SCORM package is ready for download and LMS upload</p>
          
          <div className="bg-gray-50 rounded-lg p-6 mb-6 max-w-md mx-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Package className="w-6 h-6 text-blue-600" />
                </div>
                <div className="text-left">
                  <p className="font-medium text-gray-900" data-testid="text-output-filename">{fileName}</p>
                  <p className="text-sm text-gray-500" data-testid="text-output-info">
                    {conversion.slideCount} slides
                  </p>
                </div>
              </div>
            </div>
            
            <div className="space-y-2 text-xs text-gray-600 text-left">
              <div className="flex items-center justify-between">
                <span>SCORM Version:</span>
                <span className="font-medium">1.2</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Completion Tracking:</span>
                <span className="font-medium text-secondary">✓ Enabled</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Progress Tracking:</span>
                <span className="font-medium text-secondary">✓ Enabled</span>
              </div>
              <div className="flex items-center justify-between">
                <span>LMS Compatibility:</span>
                <span className="font-medium text-secondary">✓ Universal</span>
              </div>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row justify-center space-y-3 sm:space-y-0 sm:space-x-4">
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
              onClick={() => window.location.reload()}
              size="lg"
              className="bg-primary hover:bg-primary/90 text-white px-8 py-3 text-base font-semibold"
              data-testid="button-convert-another"
            >
              <RotateCcw className="w-5 h-5 mr-2" />
              Convert Another File
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}