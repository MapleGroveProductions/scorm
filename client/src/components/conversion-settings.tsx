import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

interface ConversionSettingsProps {
  settings: {
    imageQuality: "high" | "standard";
    includeNotes: boolean;
    autoAdvance: "manual" | "5sec" | "10sec" | "15sec" | "30sec";
    mobileOptimization: "standard" | "tablet" | "phone";
  };
  onSettingsChange: (settings: {
    imageQuality: "high" | "standard";
    includeNotes: boolean;
    autoAdvance: "manual" | "5sec" | "10sec" | "15sec" | "30sec";
    mobileOptimization: "standard" | "tablet" | "phone";
  }) => void;
  "data-testid"?: string;
}

export function ConversionSettings({ settings, onSettingsChange, "data-testid": testId }: ConversionSettingsProps) {
  const updateSetting = <K extends keyof typeof settings>(key: K, value: typeof settings[K]) => {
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
            onValueChange={(value: "high" | "standard") => updateSetting('imageQuality', value)}
            data-testid="select-image-quality"
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="standard">Standard</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="lossless" disabled className="opacity-50 cursor-not-allowed">Lossless (Coming Soon)</SelectItem>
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
            <Label className="text-sm font-medium text-gray-900">Auto-Advance Slides</Label>
            <p className="text-xs text-gray-600">Automatically advance to next slide after set time</p>
          </div>
          <Select
            value={settings.autoAdvance}
            onValueChange={(value: "manual" | "5sec" | "10sec" | "15sec" | "30sec") => 
              updateSetting('autoAdvance', value)
            }
          >
            <SelectTrigger className="w-44" data-testid="select-auto-advance">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="manual">Manual (Off)</SelectItem>
              <SelectItem value="5sec">5 seconds</SelectItem>
              <SelectItem value="10sec">10 seconds</SelectItem>
              <SelectItem value="15sec">15 seconds</SelectItem>
              <SelectItem value="30sec">30 seconds</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium text-gray-900">Mobile Optimization Level</Label>
            <p className="text-xs text-gray-600">Enhanced viewing experience for mobile devices</p>
          </div>
          <Select
            value={settings.mobileOptimization}
            onValueChange={(value: "standard" | "tablet" | "phone") => 
              updateSetting('mobileOptimization', value)
            }
          >
            <SelectTrigger className="w-44" data-testid="select-mobile-optimization">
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
