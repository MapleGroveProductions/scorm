import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { apiFileUpload } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Upload, Settings, Code, Download, Play, CheckCircle, Package, RotateCcw } from "lucide-react";

interface ConversionData {
  status: 'processing' | 'completed' | 'error';
  progress: number;
  slideCount?: number;
  fileSize: number;
}

interface ProcessStatusProps {
  selectedFile: File | null;
  settings: {
    imageQuality: 'high' | 'standard' | 'low';
    includeNotes: boolean;
    autoAdvance: 'manual' | '5sec' | '10sec' | '15sec' | '30sec';
    mobileOptimization: 'standard' | 'tablet' | 'phone';
  };
  conversionId: string | null;
  onConversionStart: (id: string) => void;
  "data-testid"?: string;
}

export function ProcessStatus({ 
  selectedFile, 
  settings, 
  conversionId, 
  onConversionStart,
  "data-testid": testId 
}: ProcessStatusProps) {
  const { toast } = useToast();

  // Poll conversion status when we have a conversionId
  const { data: conversion } = useQuery<ConversionData>({
    queryKey: ['/api/conversion', conversionId],
    refetchInterval: (query) => {
      // Stop polling when conversion is complete or failed
      return query?.state?.data?.status === 'completed' || query?.state?.data?.status === 'error' ? false : 2000;
    },
    enabled: !!conversionId
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) throw new Error('No file selected');
      
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('settings', JSON.stringify(settings));

      const response = await apiFileUpload('POST', '/api/upload', formData);
      return response.json();
    },
    onSuccess: (data) => {
      onConversionStart(data.conversionId);
      toast({
        title: "Upload successful",
        description: "Your PowerPoint file is being processed.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Upload failed",
        description: error.message || "Failed to upload file",
        variant: "destructive"
      });
    }
  });

  // Calculate step statuses based on conversion progress
  const getStepStatus = (stepIndex: number) => {
    if (!conversion) {
      if (stepIndex === 0) return selectedFile ? "completed" : "pending";
      if (stepIndex === 1) return conversionId ? "processing" : "pending";
      return "pending";
    }

    const progress = conversion.progress || 0;
    
    if (stepIndex === 0) return "completed"; // Upload always complete if we have conversion
    if (stepIndex === 1) return progress >= 50 ? "completed" : "processing"; // Extract slides
    if (stepIndex === 2) return progress >= 75 ? "completed" : progress >= 50 ? "processing" : "pending"; // Generate SCORM
    if (stepIndex === 3) return progress >= 100 ? "completed" : progress >= 75 ? "processing" : "pending"; // Package & Download
    
    return "pending";
  };

  const getStepDescription = (stepIndex: number, status: string) => {
    if (stepIndex === 0) {
      return selectedFile ? `${selectedFile.name} (${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB)` : "Waiting for file...";
    }
    
    if (!conversion) {
      const defaultDescriptions = ["Ready to process", "Pending", "Pending"];
      return defaultDescriptions[stepIndex - 1] || "Pending";
    }

    if (status === "completed") return "Complete ✓";
    if (status === "processing") {
      if (stepIndex === 1) return `Processing ${conversion.slideCount || ''} slides...`;
      if (stepIndex === 2) return "Generating SCORM package...";
      if (stepIndex === 3) return "Packaging & preparing download...";
    }
    return "Waiting...";
  };

  const processSteps = [
    { icon: Upload, title: "Upload File" },
    { icon: Settings, title: "Extract Slides" }, 
    { icon: Code, title: "Generate SCORM" },
    { icon: Package, title: "Package & Download" }
  ].map((step, index) => {
    const status = getStepStatus(index);
    return {
      ...step,
      status,
      description: getStepDescription(index, status)
    };
  });

  const getStepIcon = (step: {
    icon: React.ComponentType<{ className?: string }>;
    status: string;
    title: string;
    description: string;
  }) => {
    const IconComponent = step.icon;
    const baseClasses = "w-4 h-4";
    
    if (step.status === "completed") {
      return (
        <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center text-white">
          <CheckCircle className="w-4 h-4" />
        </div>
      );
    } else if (step.status === "processing") {
      return (
        <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white">
          <IconComponent className={`${baseClasses} animate-spin`} />
        </div>
      );
    } else {
      return (
        <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-400">
          <IconComponent className={baseClasses} />
        </div>
      );
    }
  };

  // Show completion celebration when all steps are done
  const allStepsCompleted = processSteps.every(step => step.status === "completed");
  const currentProgress = conversion?.progress || 0;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6" data-testid={testId}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2">
          <div className="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-sm font-bold">
            3
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Convert File</h3>
            {conversion && (
              <p className="text-sm text-gray-600">Progress Status</p>
            )}
          </div>
        </div>
        {conversion && (
          <span className="text-sm text-gray-600 font-medium">
            {conversion.status === 'completed' ? '100%' : `${Math.round(currentProgress)}%`}
          </span>
        )}
      </div>

      {/* Progress Bar */}
      {conversion && (
        <div className="mb-6">
          <Progress 
            value={conversion.status === 'completed' ? 100 : currentProgress} 
            className="h-2"
          />
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>Converting... Please be patient. This process may take several minutes.</span>
            <span>{conversion.slideCount ? `${conversion.slideCount} slides` : ''}</span>
          </div>
        </div>
      )}


      
      <div className="flex gap-6">
        {/* Process Steps Column */}
        <div className="flex-1 space-y-4">
          {processSteps.map((step, index) => (
            <div key={index} className="flex items-center space-x-3">
              {getStepIcon(step)}
              <div className="flex-1">
                <p className={`text-sm font-medium ${step.status === 'completed' ? 'text-green-700' : 'text-gray-700'}`}>
                  {step.title}
                </p>
                <p className={`text-xs ${step.status === 'completed' ? 'text-green-600' : 'text-gray-500'}`}>
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* SCORM Package Info Box */}
        <div className="w-64 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h4 className="text-sm font-semibold text-blue-900 mb-3 flex items-center gap-2">
            <div className="w-4 h-4 text-blue-600">📦</div>
            SCORM Package Info
          </h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-blue-700">Version:</span>
              <span className="font-medium text-blue-900">SCORM 1.2</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-blue-700">Slide Quality:</span>
              <span className="font-medium text-blue-900">
                {settings.imageQuality === 'high' ? 'High' : 'Standard'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-blue-700">Include Slide Notes:</span>
              <span className="font-medium text-blue-900">
                {settings.includeNotes ? 'Yes' : 'No'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-blue-700">Auto-Advance Slides:</span>
              <span className="font-medium text-blue-900">
                {settings.autoAdvance === 'manual' ? 'Manual (Off)' :
                 settings.autoAdvance === '5sec' ? '5 seconds' :
                 settings.autoAdvance === '10sec' ? '10 seconds' :
                 settings.autoAdvance === '15sec' ? '15 seconds' :
                 settings.autoAdvance === '30sec' ? '30 seconds' : 'Manual (Off)'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-blue-700">Mobile Optimization:</span>
              <span className="font-medium text-blue-900">
                {settings.mobileOptimization === 'standard' ? 'Standard' :
                 settings.mobileOptimization === 'tablet' ? 'Tablet Optimized' :
                 settings.mobileOptimization === 'phone' ? 'Phone Optimized' : 'Standard'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-blue-700">LMS Compatibility:</span>
              <span className="font-medium text-blue-900">Universal</span>
            </div>
          </div>
        </div>
      </div>

      {!conversionId && (
        <Button 
          className="w-full mt-6"
          onClick={() => uploadMutation.mutate()}
          disabled={!selectedFile || uploadMutation.isPending}
          data-testid="button-start-conversion"
        >
          {uploadMutation.isPending ? (
            <>
              <Settings className="w-4 h-4 mr-2 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <Play className="w-4 h-4 mr-2" />
              Start Conversion
            </>
          )}
        </Button>
      )}

      {allStepsCompleted && conversion?.status === 'completed' && (
        <div className="flex flex-col sm:flex-row justify-center space-y-3 sm:space-y-0 sm:space-x-4 mt-6">
          <Button 
            onClick={() => window.open(`/api/download/${conversionId}`, '_blank')} 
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
      )}

    </div>
  );
}
