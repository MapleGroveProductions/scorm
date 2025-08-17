import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

interface ConversionSettingsProps {
  settings: {
    imageQuality: "high" | "standard";
    includeNotes: boolean;
    autoAdvance: boolean;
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
      </div>
    </div>
  );
}
