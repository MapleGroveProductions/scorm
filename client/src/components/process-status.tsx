import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { apiFileUpload } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Upload, Settings, Code, Download, Play, CheckCircle, Package } from "lucide-react";

interface ConversionData {
  status: 'processing' | 'completed' | 'error';
  progress: number;
  slideCount?: number;
  fileSize: number;
}

interface ProcessStatusProps {
  selectedFile: File | null;
  settings: any;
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
    refetchInterval: (data) => {
      // Stop polling when conversion is complete or failed
      return data?.status === 'completed' || data?.status === 'error' ? false : 2000;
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

  const getStepIcon = (step: any) => {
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
            <h3 className="text-lg font-semibold text-gray-900">Start Conversion</h3>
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
            <span>Converting...</span>
            <span>{conversion.slideCount ? `${conversion.slideCount} slides` : ''}</span>
          </div>
        </div>
      )}

      {/* Completion Celebration */}
      {allStepsCompleted && conversion?.status === 'completed' && (
        <div className="text-center mb-6 p-4 bg-green-50 rounded-lg border border-green-200">
          <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-2">
            <CheckCircle className="w-6 h-6 text-white" />
          </div>
          <h4 className="text-lg font-semibold text-green-800 mb-1">Conversion Complete!</h4>
          <p className="text-sm text-green-600">Your SCORM package is ready for download</p>
        </div>
      )}
      
      <div className="space-y-4">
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
        <Button 
          className="w-full mt-4 bg-green-600 hover:bg-green-700"
          onClick={() => window.open(`/api/download/${conversionId}`, '_blank')}
          data-testid="button-download-scorm"
        >
          <Download className="w-4 h-4 mr-2" />
          Download SCORM Package
        </Button>
      )}
    </div>
  );
}
