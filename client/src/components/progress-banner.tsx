import { useQuery } from "@tanstack/react-query";
import { Progress } from "@/components/ui/progress";
import { CheckCircle, Upload, Settings, Code, Package, Download } from "lucide-react";

interface ConversionData {
  status: 'processing' | 'completed' | 'error';
  progress: number;
  slideCount?: number;
  fileSize: number;
}

interface ProgressBannerProps {
  conversionId: string;
  selectedFile: File | null;
}

export function ProgressBanner({ conversionId, selectedFile }: ProgressBannerProps) {
  const { data: conversion } = useQuery<ConversionData>({
    queryKey: ['/api/conversion', conversionId],
    refetchInterval: (data) => {
      const conv = data as ConversionData;
      return conv?.status === 'completed' || conv?.status === 'error' ? false : 2000;
    },
    enabled: !!conversionId
  });

  // Don't show banner if conversion is completed - let CompletionMessage handle it
  if (conversion?.status === 'completed') {
    return null;
  }

  const currentProgress = conversion?.progress || 0;
  
  // Calculate which step is active
  const getActiveStep = () => {
    if (currentProgress < 25) return 0; // Upload
    if (currentProgress < 50) return 1; // Extract
    if (currentProgress < 75) return 2; // Generate
    return 3; // Package
  };

  const activeStep = getActiveStep();
  
  const steps = [
    { icon: Upload, label: "Upload Complete", progress: 25 },
    { icon: Settings, label: "Extracting Slides", progress: 50 },
    { icon: Code, label: "Generating SCORM", progress: 75 },
    { icon: Package, label: "Packaging Download", progress: 100 }
  ];

  return (
    <div className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm animate-in slide-in-from-top duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center animate-pulse">
              <Settings className="w-4 h-4 text-white animate-spin" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Converting to SCORM...</h3>
              <p className="text-sm text-gray-600">
                {selectedFile?.name} • {conversion?.slideCount ? `${conversion.slideCount} slides` : 'Processing...'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-blue-600">{Math.round(currentProgress)}%</div>
            <div className="text-xs text-gray-500">Complete</div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-4">
          <Progress value={currentProgress} className="h-3" />
        </div>

        {/* Step Indicators */}
        <div className="grid grid-cols-4 gap-4">
          {steps.map((step, index) => {
            const StepIcon = step.icon;
            const isCompleted = currentProgress >= step.progress;
            const isActive = index === activeStep;
            
            return (
              <div key={index} className="flex items-center space-x-2">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center transition-all duration-300 ${
                  isCompleted 
                    ? 'bg-green-500 text-white' 
                    : isActive 
                      ? 'bg-blue-500 text-white animate-pulse' 
                      : 'bg-gray-200 text-gray-400'
                }`}>
                  {isCompleted ? (
                    <CheckCircle className="w-3 h-3" />
                  ) : (
                    <StepIcon className={`w-3 h-3 ${isActive ? 'animate-pulse' : ''}`} />
                  )}
                </div>
                <span className={`text-xs font-medium transition-colors duration-300 ${
                  isCompleted 
                    ? 'text-green-700' 
                    : isActive 
                      ? 'text-blue-700' 
                      : 'text-gray-500'
                }`}>
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}