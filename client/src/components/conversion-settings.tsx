import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

interface ConversionSettingsProps {
  settings: {
    imageQuality: "high" | "standard";
    includeNotes: boolean;
    autoAdvance: boolean;
    slideTiming: "manual" | "30sec" | "1min" | "2min" | "5min";
    mobileOptimization: "standard" | "tablet" | "phone";
  };
  onSettingsChange: (settings: any) => void;
  "data-testid"?: string;
}

export function ConversionSettings({ settings, onSettingsChange, "data-testid": testId }: ConversionSettingsProps) {
  const updateSetting = (key: string, value: any) => {
    onSettingsChange({
      ...settings,
      [key]: value
    });
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6" data-testid={testId}>
      <div className="flex items-center space-x-2 mb-4">
        <div className="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-sm font-bold">
          2
        </div>
        <h3 className="text-lg font-semibold text-gray-900">Select Conversion Settings</h3>
      </div>
      
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium text-gray-900">Slide Quality</Label>
            <p className="text-xs text-gray-600">Controls slide image resolution and file size</p>
          </div>
          <Select 
            value={settings.imageQuality} 
            onValueChange={(value) => updateSetting('imageQuality', value)}
            data-testid="select-image-quality"
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="high">High Quality (300 DPI)</SelectItem>
              <SelectItem value="standard">Standard Quality (200 DPI)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium text-gray-900">Include Slide Notes</Label>
            <p className="text-xs text-gray-600">Add speaker notes as accessible content</p>
          </div>
          <Switch 
            checked={settings.includeNotes} 
            onCheckedChange={(checked) => updateSetting('includeNotes', checked)}
            data-testid="switch-include-notes"
          />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium text-gray-900">Auto-advance Slides</Label>
            <p className="text-xs text-gray-600">Automatically advance after timing</p>
          </div>
          <Switch 
            checked={settings.autoAdvance} 
            onCheckedChange={(checked) => updateSetting('autoAdvance', checked)}
            data-testid="switch-auto-advance"
          />
        </div>

        {/* Slide Timing Control */}
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <label className="text-sm font-medium text-gray-700" data-testid="label-slide-timing">
              Slide Timing Control
            </label>
            <p className="text-xs text-gray-500 mt-1">
              Set automatic advance timing for each slide
            </p>
          </div>
          <Select
            value={settings.slideTiming}
            onValueChange={(value: "manual" | "30sec" | "1min" | "2min" | "5min") => 
              onSettingsChange({
                ...settings, 
                slideTiming: value
              })
            }
          >
            <SelectTrigger className="w-48" data-testid="select-slide-timing">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="manual">Manual (learner controls)</SelectItem>
              <SelectItem value="30sec">30 seconds</SelectItem>
              <SelectItem value="1min">1 minute</SelectItem>
              <SelectItem value="2min">2 minutes</SelectItem>
              <SelectItem value="5min">5 minutes</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Mobile Optimization Level */}
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <label className="text-sm font-medium text-gray-700" data-testid="label-mobile-optimization">
              Mobile Optimization Level
            </label>
            <p className="text-xs text-gray-500 mt-1">
              Enhanced viewing experience for mobile devices
            </p>
          </div>
          <Select
            value={settings.mobileOptimization}
            onValueChange={(value: "standard" | "tablet" | "phone") => 
              onSettingsChange({
                ...settings, 
                mobileOptimization: value
              })
            }
          >
            <SelectTrigger className="w-48" data-testid="select-mobile-optimization">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="standard">Standard</SelectItem>
              <SelectItem value="tablet">Tablet Optimized</SelectItem>
              <SelectItem value="phone">Phone Optimized</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
