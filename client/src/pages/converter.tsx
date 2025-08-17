import { useState } from "react";
import { UploadArea } from "@/components/upload-area";
import { ConversionSettings } from "@/components/conversion-settings";
import { ProcessStatus } from "@/components/process-status";

import { CompletionMessage } from "@/components/completion-message";
import { ArrowLeftRight, Shield, Info, Code, Smartphone, Globe, TrendingUp, GraduationCap } from "lucide-react";

export default function Converter() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [conversionId, setConversionId] = useState<string | null>(null);
  const [hasCompletedConversion, setHasCompletedConversion] = useState<boolean>(false);
  const [settings, setSettings] = useState({
    imageQuality: "standard" as "high" | "standard",
    includeNotes: true,
    autoAdvance: "manual" as "manual" | "5sec" | "10sec" | "15sec" | "30sec",
    mobileOptimization: "standard" as "standard" | "tablet" | "phone",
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



      {/* Main Content - Single Column Flow */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Step 1: Upload PowerPoint File */}
        <div className="mb-8">
          <UploadArea 
            selectedFile={selectedFile} 
            onFileSelect={setSelectedFile}
            disabled={hasCompletedConversion}
            hasCompletedConversion={hasCompletedConversion}
            data-testid="upload-area"
          />
        </div>

        {/* Step 2: Conversion Settings */}
        {selectedFile && (
          <div className="mb-8">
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
            <ProcessStatus 
              selectedFile={selectedFile}
              settings={settings}
              conversionId={conversionId}
              onConversionStart={setConversionId}
              data-testid="process-status"
            />
          </div>
        )}



        {/* Bottom Information Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-16">
          
          {/* LMS Compatibility Info */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center space-x-2 mb-4">
              <Shield className="w-5 h-5 text-secondary" />
              <h3 className="text-lg font-semibold text-gray-900">LMS Compatibility</h3>
            </div>
            
            <div className="space-y-3">
              {['Cornerstone OnDemand', 'SAP SuccessFactors', 'Workday Learning', 'Docebo', 'Moodle'].map((platform) => (
                <div key={platform} className="flex items-center space-x-3">
                  <div className="w-4 h-4 text-secondary">✓</div>
                  <span className="text-sm text-gray-700">{platform}</span>
                </div>
              ))}
            </div>

            <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
              <div className="flex items-center space-x-2">
                <Info className="w-4 h-4 text-blue-600" />
                <p className="text-xs text-blue-800">SCORM 1.2 ensures universal compatibility across all major LMS platforms</p>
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
        <div className="technical-specs py-10 px-8 bg-gradient-to-br from-gray-50 to-white my-10 border-t border-b border-gray-200">
          <div className="specs-container max-w-4xl mx-auto text-center">
            <h3 className="specs-title text-2xl font-semibold text-gray-900 mb-8">Technical Specifications</h3>
            
            <div className="specs-grid flex justify-center items-center flex-wrap gap-6 md:gap-8">
              <div className="spec-item flex items-center gap-3 py-4 px-6 bg-white rounded-full border border-gray-200 transition-all duration-300 hover:transform hover:translate-y-[-2px] hover:shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:border-blue-400 min-w-52 justify-center">
                <div className="spec-icon w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center">
                  <Code className="w-4 h-4 text-blue-600" />
                </div>
                <span className="spec-text text-base font-medium text-gray-900 whitespace-nowrap">SCORM 1.2</span>
              </div>
              
              <div className="spec-item flex items-center gap-3 py-4 px-6 bg-white rounded-full border border-gray-200 transition-all duration-300 hover:transform hover:translate-y-[-2px] hover:shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:border-blue-400 min-w-52 justify-center">
                <div className="spec-icon w-8 h-8 bg-green-50 rounded-lg flex items-center justify-center">
                  <Smartphone className="w-4 h-4 text-green-600" />
                </div>
                <span className="spec-text text-base font-medium text-gray-900 whitespace-nowrap">HTML5 Player</span>
              </div>
              
              <div className="spec-item flex items-center gap-3 py-4 px-6 bg-white rounded-full border border-gray-200 transition-all duration-300 hover:transform hover:translate-y-[-2px] hover:shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:border-blue-400 min-w-52 justify-center">
                <div className="spec-icon w-8 h-8 bg-purple-50 rounded-lg flex items-center justify-center">
                  <Globe className="w-4 h-4 text-purple-600" />
                </div>
                <span className="spec-text text-base font-medium text-gray-900 whitespace-nowrap">Cross-Browser</span>
              </div>
              
              <div className="spec-item flex items-center gap-3 py-4 px-6 bg-white rounded-full border border-gray-200 transition-all duration-300 hover:transform hover:translate-y-[-2px] hover:shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:border-blue-400 min-w-52 justify-center">
                <div className="spec-icon w-8 h-8 bg-orange-50 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-orange-600" />
                </div>
                <span className="spec-text text-base font-medium text-gray-900 whitespace-nowrap">Progress Tracking</span>
              </div>
              
              <div className="spec-item flex items-center gap-3 py-4 px-6 bg-white rounded-full border border-gray-200 transition-all duration-300 hover:transform hover:translate-y-[-2px] hover:shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:border-blue-400 min-w-52 justify-center">
                <div className="spec-icon w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center">
                  <GraduationCap className="w-4 h-4 text-indigo-600" />
                </div>
                <span className="spec-text text-base font-medium text-gray-900 whitespace-nowrap">LMS Compatible</span>
              </div>
              
              <div className="spec-item flex items-center gap-3 py-4 px-6 bg-white rounded-full border border-gray-200 transition-all duration-300 hover:transform hover:translate-y-[-2px] hover:shadow-[0_4px_15px_rgba(0,0,0,0.08)] hover:border-blue-400 min-w-52 justify-center">
                <div className="spec-icon w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center">
                  <Shield className="w-4 h-4 text-emerald-600" />
                </div>
                <span className="spec-text text-base font-medium text-gray-900 whitespace-nowrap">Accessibility Ready</span>
              </div>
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