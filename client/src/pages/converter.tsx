import { useState } from "react";
import { UploadArea } from "@/components/upload-area";
import { ConversionSettings } from "@/components/conversion-settings";
import { ProcessStatus } from "@/components/process-status";
import { ProgressBanner } from "@/components/progress-banner";
import { CompletionMessage } from "@/components/completion-message";
import { ArrowLeftRight, Shield, Info, Code, Smartphone, Globe, TrendingUp } from "lucide-react";

export default function Converter() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [conversionId, setConversionId] = useState<string | null>(null);
  const [settings, setSettings] = useState({
    imageQuality: "high" as "high" | "standard",
    includeNotes: true,
    autoAdvance: false,
  });

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <ArrowLeftRight className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">SCORM Converter</h1>
                <p className="text-xs text-gray-500">PowerPoint to SCORM 1.2</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">Universal LMS Compatible</span>
              <div className="w-3 h-3 bg-secondary rounded-full"></div>
            </div>
          </div>
        </div>
      </header>

      {/* Sticky Progress Banner - Shows during conversion */}
      {conversionId && <ProgressBanner conversionId={conversionId} selectedFile={selectedFile} />}

      {/* Main Content - Single Column Flow */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Step 1: Upload PowerPoint File */}
        <div className="mb-8">
          <div className="flex items-center mb-4">
            <div className="w-8 h-8 bg-primary text-white rounded-full flex items-center justify-center text-sm font-bold mr-3">
              1
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Upload PowerPoint File</h2>
          </div>
          <UploadArea 
            selectedFile={selectedFile} 
            onFileSelect={setSelectedFile}
            data-testid="upload-area"
          />
        </div>

        {/* Step 2: Conversion Settings */}
        {selectedFile && (
          <div className="mb-8">
            <div className="flex items-center mb-4">
              <div className="w-8 h-8 bg-primary text-white rounded-full flex items-center justify-center text-sm font-bold mr-3">
                2
              </div>
              <h2 className="text-xl font-semibold text-gray-900">Conversion Settings</h2>
            </div>
            <ConversionSettings 
              settings={settings} 
              onSettingsChange={setSettings}
              data-testid="conversion-settings"
            />
          </div>
        )}

        {/* Step 3: Process Status / Start Conversion */}
        {selectedFile && (
          <div className="mb-8">
            <div className="flex items-center mb-4">
              <div className="w-8 h-8 bg-primary text-white rounded-full flex items-center justify-center text-sm font-bold mr-3">
                3
              </div>
              <h2 className="text-xl font-semibold text-gray-900">
                {conversionId ? 'Conversion Progress' : 'Start Conversion'}
              </h2>
            </div>
            {!conversionId && (
              <ProcessStatus 
                selectedFile={selectedFile}
                settings={settings}
                conversionId={conversionId}
                onConversionStart={setConversionId}
                data-testid="process-status"
              />
            )}
          </div>
        )}

        {/* Step 4: Completion Message - Shows in main content area when done */}
        {conversionId && <CompletionMessage conversionId={conversionId} selectedFile={selectedFile} />}

        {/* Bottom Information Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-16">
          
          {/* LMS Compatibility Info */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center space-x-2 mb-4">
              <Shield className="w-5 h-5 text-secondary" />
              <h3 className="text-lg font-semibold text-gray-900">LMS Compatibility</h3>
            </div>
            
            <div className="space-y-3">
              {['Moodle', 'Blackboard', 'Canvas', 'Cornerstone', 'SAP SuccessFactors'].map((platform) => (
                <div key={platform} className="flex items-center justify-between">
                  <span className="text-sm text-gray-700">{platform}</span>
                  <div className="w-4 h-4 text-secondary">✓</div>
                </div>
              ))}
            </div>

            <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-200">
              <div className="flex items-center space-x-2">
                <Info className="w-4 h-4 text-secondary" />
                <p className="text-xs text-green-800">SCORM 1.2 ensures universal compatibility across all major LMS platforms</p>
              </div>
            </div>
          </div>

          {/* Package Preview Info */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Package Preview</h3>
            
            <div className="space-y-2 text-sm text-gray-600">
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 text-warning">📁</div>
                <span>scorm_package.zip</span>
              </div>
              <div className="flex items-center space-x-2 ml-6">
                <div className="w-4 h-4 text-blue-500">📄</div>
                <span>imsmanifest.xml</span>
              </div>
              <div className="flex items-center space-x-2 ml-6">
                <div className="w-4 h-4 text-orange-500">📄</div>
                <span>index.html</span>
              </div>
              <div className="flex items-center space-x-2 ml-6">
                <div className="w-4 h-4 text-warning">📁</div>
                <span>slides/</span>
              </div>
              <div className="flex items-center space-x-2 ml-12">
                <div className="w-4 h-4 text-green-500">🖼️</div>
                <span>slide_001.png</span>
              </div>
              <div className="flex items-center space-x-2 ml-12">
                <div className="w-4 h-4 text-green-500">🖼️</div>
                <span>slide_002.png</span>
              </div>
              <div className="flex items-center space-x-2 ml-12">
                <div className="w-4 h-4 text-gray-400">⋯</div>
                <span>...</span>
              </div>
            </div>
          </div>
        </div>

        {/* Technical Specifications */}
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Technical Specifications</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mx-auto mb-3">
                <Code className="w-6 h-6 text-blue-600" />
              </div>
              <h4 className="font-medium text-gray-900 mb-1">SCORM 1.2</h4>
              <p className="text-sm text-gray-600">Most widely supported SCORM version across all LMS platforms</p>
            </div>
            
            <div className="text-center">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mx-auto mb-3">
                <Smartphone className="w-6 h-6 text-green-600" />
              </div>
              <h4 className="font-medium text-gray-900 mb-1">HTML5 Player</h4>
              <p className="text-sm text-gray-600">Responsive design works on desktop, tablet, and mobile devices</p>
            </div>
            
            <div className="text-center">
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mx-auto mb-3">
                <Globe className="w-6 h-6 text-purple-600" />
              </div>
              <h4 className="font-medium text-gray-900 mb-1">Cross-Browser</h4>
              <p className="text-sm text-gray-600">Compatible with Chrome, Firefox, Safari, Edge, and Internet Explorer 11+</p>
            </div>
            
            <div className="text-center">
              <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mx-auto mb-3">
                <TrendingUp className="w-6 h-6 text-orange-600" />
              </div>
              <h4 className="font-medium text-gray-900 mb-1">Progress Tracking</h4>
              <p className="text-sm text-gray-600">Automatic completion detection and progress reporting to LMS</p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 py-6 mt-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-sm text-gray-600">
            Powered by iLovePDF API • SCORM 1.2 Compliant • Universal LMS Compatibility
          </p>
        </div>
      </footer>
    </div>
  );
}