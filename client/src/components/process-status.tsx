import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { apiFileUpload } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Upload, Settings, Code, Download, Play } from "lucide-react";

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

  const processSteps = [
    {
      icon: Upload,
      title: "Upload File",
      description: selectedFile ? "File ready" : "Waiting for file...",
      status: selectedFile ? "completed" : "pending"
    },
    {
      icon: Settings,
      title: "Extract Slides",
      description: conversionId ? "Processing..." : "Ready to process",
      status: conversionId ? "processing" : "pending"
    },
    {
      icon: Code,
      title: "Generate SCORM",
      description: "Pending",
      status: "pending"
    },
    {
      icon: Download,
      title: "Package & Download",
      description: "Pending",
      status: "pending"
    }
  ];

  const getStepIcon = (step: any) => {
    const IconComponent = step.icon;
    const baseClasses = "w-4 h-4";
    
    if (step.status === "completed") {
      return <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-white">✓</div>;
    } else if (step.status === "processing") {
      return (
        <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white">
          <IconComponent className={`${baseClasses} animate-pulse`} />
        </div>
      );
    } else {
      return (
        <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
          <IconComponent className={baseClasses} />
        </div>
      );
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6" data-testid={testId}>
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Process Status</h3>
      
      <div className="space-y-4">
        {processSteps.map((step, index) => (
          <div key={index} className="flex items-center space-x-3">
            {getStepIcon(step)}
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-700">{step.title}</p>
              <p className="text-xs text-gray-500">{step.description}</p>
            </div>
          </div>
        ))}
      </div>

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
    </div>
  );
}
