import { useCallback } from "react";
import { Upload, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface UploadAreaProps {
  selectedFile: File | null;
  onFileSelect: (file: File | null) => void;
  disabled?: boolean;
  hasCompletedConversion?: boolean;
  "data-testid"?: string;
}

export function UploadArea({ selectedFile, onFileSelect, disabled = false, hasCompletedConversion = false, "data-testid": testId }: UploadAreaProps) {
  const { toast } = useToast();

  const handleFileSelect = useCallback((file: File) => {
    if (disabled || hasCompletedConversion) {
      toast({
        title: "Purchase required",
        description: "Purchase required for additional conversions. Click 'Convert Another Course' to continue.",
        variant: "destructive"
      });
      return;
    }

    if (file.type !== 'application/vnd.openxmlformats-officedocument.presentationml.presentation' && !file.name.endsWith('.pptx')) {
      toast({
        title: "Invalid file type",
        description: "Please select a .pptx PowerPoint file.",
        variant: "destructive"
      });
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Please select a file smaller than 50MB.",
        variant: "destructive"
      });
      return;
    }

    onFileSelect(file);
  }, [onFileSelect, toast, disabled, hasCompletedConversion]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className={`bg-white rounded-xl shadow-sm border border-gray-200 p-6 ${disabled || hasCompletedConversion ? 'opacity-50 pointer-events-none' : ''}`} data-testid={testId}>
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-sm font-bold">
              1
            </div>
            <h2 className="text-lg font-semibold text-gray-900">Upload PowerPoint File</h2>
          </div>
          <p className="text-sm text-gray-600 mt-1 ml-8">
            {hasCompletedConversion 
              ? "Purchase required for additional conversions" 
              : "Convert your .pptx presentation to SCORM 1.2 package"
            }
          </p>
        </div>
        <div className="flex items-center space-x-2 text-sm text-gray-500">
          <div className="w-4 h-4 text-secondary">🛡️</div>
          <span>Secure Upload</span>
        </div>
      </div>

      {!selectedFile ? (
        <div 
          className="upload-area group border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer transition-all duration-300 ease-in-out hover:bg-[#2c5aa0] hover:border-white hover:scale-[1.02]"
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          onDragEnter={(e) => e.preventDefault()}
          onClick={() => document.getElementById('file-input')?.click()}
          data-testid="file-drop-zone"
        >
          <div className="space-y-4">
            <div className="upload-icon w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto transition-all duration-300 group-hover:bg-white group-hover:scale-110">
              <Upload className="w-8 h-8 text-gray-400 group-hover:text-[#2c5aa0]" />
            </div>
            <div>
              <p className="upload-text text-lg font-medium text-gray-900 group-hover:text-white group-hover:font-medium">Drop your PowerPoint file here</p>
              <p className="upload-subtext text-sm text-gray-600 mt-1 group-hover:text-white group-hover:opacity-80">or click to browse (.pptx files only, max 50MB)</p>
            </div>
            <Button className="choose-file-btn inline-flex items-center px-4 py-2 group-hover:bg-white group-hover:text-[#2c5aa0] group-hover:border-2 group-hover:border-white group-hover:font-semibold group-hover:translate-y-[-1px] group-hover:shadow-[0_4px_12px_rgba(255,255,255,0.3)]" data-testid="button-choose-file">
              <Upload className="w-4 h-4 mr-2" />
              Choose File
            </Button>
          </div>
          <input
            id="file-input"
            type="file"
            accept=".pptx"
            onChange={handleFileInput}
            className="hidden"
            data-testid="input-file"
          />
        </div>
      ) : (
        <div className="mt-6 p-4 bg-gray-50 rounded-lg border" data-testid="file-info">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                <FileText className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <p className="font-medium text-gray-900" data-testid="text-filename">{selectedFile.name}</p>
                <p className="text-sm text-gray-500" data-testid="text-filesize">{formatFileSize(selectedFile.size)}</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onFileSelect(null)}
              className="text-gray-400 hover:text-gray-600"
              data-testid="button-remove-file"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
