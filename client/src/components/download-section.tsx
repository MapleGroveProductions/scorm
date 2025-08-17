import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { CheckCircle, Download, Eye, AlertCircle, Settings, Code, Package } from "lucide-react";

interface DownloadSectionProps {
  conversionId: string;
  "data-testid"?: string;
}

export function DownloadSection({ conversionId, "data-testid": testId }: DownloadSectionProps) {
  const { data: conversion, isLoading } = useQuery({
    queryKey: ['/api/conversion', conversionId],
    refetchInterval: (data) => {
      // Stop polling when conversion is complete or failed
      return data?.status === 'completed' || data?.status === 'error' ? false : 2000;
    },
    enabled: !!conversionId
  });

  const handleDownload = () => {
    window.open(`/api/download/${conversionId}`, '_blank');
  };

  const handlePreview = () => {
    // Open the SCORM package in a new window/tab for preview
    window.open(`/api/preview/${conversionId}`, '_blank');
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6" data-testid={testId}>
        <div className="text-center py-8">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading conversion status...</p>
        </div>
      </div>
    );
  }

  if (!conversion) {
    return null;
  }

  // Show progress section during processing
  if (conversion.status === 'processing') {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6" data-testid={testId}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Converting to SCORM...</h3>
          <span className="text-sm text-gray-600">
            {conversion.slideCount ? `Processing ${conversion.slideCount} slides` : 'Processing...'}
          </span>
        </div>
        
        <Progress value={conversion.progress || 0} className="mb-4" />
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="text-center">
            <div className="w-12 h-12 bg-secondary rounded-full flex items-center justify-center mx-auto mb-2">
              <CheckCircle className="w-6 h-6 text-white" />
            </div>
            <p className="text-sm font-medium text-gray-900">File Uploaded</p>
            <p className="text-xs text-gray-500">{(conversion.fileSize / (1024 * 1024)).toFixed(1)} MB processed</p>
          </div>
          
          <div className="text-center">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2 ${
              conversion.progress >= 50 ? 'bg-secondary' : 'bg-primary'
            }`}>
              {conversion.progress >= 50 ? (
                <CheckCircle className="w-6 h-6 text-white" />
              ) : (
                <Settings className="w-6 h-6 text-white animate-spin" />
              )}
            </div>
            <p className="text-sm font-medium text-gray-900">Extracting Slides</p>
            <p className="text-xs text-gray-500">
              {conversion.progress >= 50 ? 'Complete' : 'Processing...'}
            </p>
          </div>
          
          <div className="text-center">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2 ${
              conversion.progress >= 75 ? 'bg-secondary' : conversion.progress >= 50 ? 'bg-primary' : 'bg-gray-200'
            }`}>
              {conversion.progress >= 75 ? (
                <CheckCircle className="w-6 h-6 text-white" />
              ) : conversion.progress >= 50 ? (
                <Code className="w-6 h-6 text-white animate-pulse" />
              ) : (
                <Code className="w-6 h-6 text-gray-400" />
              )}
            </div>
            <p className="text-sm font-medium text-gray-700">Generate SCORM</p>
            <p className="text-xs text-gray-500">
              {conversion.progress >= 75 ? 'Complete' : conversion.progress >= 50 ? 'Processing...' : 'Waiting...'}
            </p>
          </div>
          
          <div className="text-center">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2 ${
              conversion.progress >= 100 ? 'bg-secondary' : conversion.progress >= 75 ? 'bg-primary' : 'bg-gray-200'
            }`}>
              {conversion.progress >= 100 ? (
                <CheckCircle className="w-6 h-6 text-white" />
              ) : conversion.progress >= 75 ? (
                <Package className="w-6 h-6 text-white animate-pulse" />
              ) : (
                <Download className="w-6 h-6 text-gray-400" />
              )}
            </div>
            <p className="text-sm font-medium text-gray-700">Package & Download</p>
            <p className="text-xs text-gray-500">
              {conversion.progress >= 100 ? 'Ready' : conversion.progress >= 75 ? 'Packaging...' : 'Pending'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Show error section
  if (conversion.status === 'error') {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6" data-testid={testId}>
        <div className="text-center py-8">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10 text-red-600" />
          </div>
          <h3 className="text-2xl font-semibold text-gray-900 mb-2">Conversion Failed</h3>
          <p className="text-gray-600 mb-4">{conversion.errorMessage || 'An unknown error occurred'}</p>
          <Button onClick={() => window.location.reload()}>Try Again</Button>
        </div>
      </div>
    );
  }

  // Show download section when complete
  if (conversion.status === 'completed') {
    const fileName = conversion.fileName.replace('.pptx', '_scorm.zip');
    
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6" data-testid={testId}>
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
              className="font-medium"
              data-testid="button-download-package"
            >
              <Download className="w-4 h-4 mr-2" />
              Download SCORM Package
            </Button>
            <Button 
              variant="outline" 
              onClick={handlePreview} 
              className="font-medium"
              data-testid="button-preview-package"
            >
              <Eye className="w-4 h-4 mr-2" />
              Preview Course
            </Button>
          </div>
          
          <div className="mt-6 text-sm text-gray-500">
            <p>Need help uploading to your LMS? <a href="#" className="text-primary hover:underline">View upload instructions</a></p>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
