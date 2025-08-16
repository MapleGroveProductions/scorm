import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

interface ConversionSettingsProps {
  settings: {
    imageQuality: "high" | "medium" | "low";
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
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Conversion Settings</h3>
      
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium text-gray-900">Image Quality</Label>
            <p className="text-xs text-gray-600">Higher quality increases file size</p>
          </div>
          <Select 
            value={settings.imageQuality} 
            onValueChange={(value) => updateSetting('imageQuality', value)}
            data-testid="select-image-quality"
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="high">High (PNG)</SelectItem>
              <SelectItem value="medium">Medium (JPG 90%)</SelectItem>
              <SelectItem value="low">Low (JPG 70%)</SelectItem>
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
