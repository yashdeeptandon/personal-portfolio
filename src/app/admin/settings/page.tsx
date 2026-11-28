"use client";

import { useState, useEffect } from "react";
import { BarChart3, Globe, Loader2, Mail, Paintbrush, Settings, ShieldCheck } from "lucide-react";
import { ISettings } from "@/types";
import StatusMessage from "@/components/ui/StatusMessage";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SettingsSectionProps {
  settings: ISettings;
  onSave: (data: Partial<ISettings>) => void;
  saving: boolean;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<ISettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("general");

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/settings");
      if (!response.ok) throw new Error("Failed to fetch settings");

      const data = await response.json();
      setSettings(data.data.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (sectionData: Partial<ISettings>) => {
    try {
      setSaving(true);
      setError(null);
      setSuccess(null);

      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(sectionData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to save settings");
      }

      const data = await response.json();
      setSettings(data.data.settings);
      setSuccess("Settings saved successfully!");

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: "general", name: "General", icon: Globe },
    { id: "contact", name: "Contact", icon: Mail },
    { id: "analytics", name: "Analytics", icon: BarChart3 },
    { id: "appearance", name: "Appearance", icon: Paintbrush },
    { id: "features", name: "Features", icon: Settings },
    { id: "security", name: "Security", icon: ShieldCheck },
  ];

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <StatusMessage kind="loading" title="Loading settings" />
      </div>
    );
  }

  if (!settings) {
    return (
      <StatusMessage kind="error">Failed to load settings.</StatusMessage>
    );
  }

  return (
    <div className="space-y-10">
      {/* Header */}
      <header className="border-b border-border pb-8">
        <p className="micro-cap text-muted-foreground">Admin / Configuration</p>
        <h1 className="mt-3 display-lg text-foreground">Settings</h1>
        <p className="mt-3 caption text-muted-foreground">
          Configure your portfolio website settings and preferences.
        </p>
      </header>

      {/* Success/Error Messages */}
      {success && (
        <StatusMessage kind="success">{success}</StatusMessage>
      )}
      {error && (
        <StatusMessage kind="error">{error}</StatusMessage>
      )}

      <div className="flex flex-col lg:flex-row lg:gap-10">
        {/* Sidebar Navigation */}
        <div className="lg:w-64 lg:shrink-0">
          <nav aria-label="Settings sections" className="flex gap-px overflow-x-auto border border-border bg-border lg:flex-col lg:overflow-visible">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={activeTab === tab.id ? "page" : undefined}
                className={cn(
                  "relative flex min-h-11 shrink-0 items-center gap-3 bg-background px-4 micro-cap transition-colors lg:w-full",
                  activeTab === tab.id
                    ? "text-foreground before:absolute before:inset-x-0 before:bottom-0 before:h-0.5 before:bg-foreground lg:before:inset-x-auto lg:before:inset-y-0 lg:before:left-0 lg:before:h-auto lg:before:w-0.5"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <tab.icon className="size-4" aria-hidden />
                {tab.name}
              </button>
            ))}
          </nav>
        </div>

        {/* Main Content */}
        <div className="mt-6 flex-1 lg:mt-0">
          <div className="border border-border">
            {activeTab === "general" && (
              <GeneralSettings settings={settings} onSave={handleSave} saving={saving} />
            )}
            {activeTab === "contact" && (
              <ContactSettings settings={settings} onSave={handleSave} saving={saving} />
            )}
            {activeTab === "analytics" && (
              <AnalyticsSettings settings={settings} onSave={handleSave} saving={saving} />
            )}
            {activeTab === "appearance" && (
              <AppearanceSettings settings={settings} onSave={handleSave} saving={saving} />
            )}
            {activeTab === "features" && (
              <FeaturesSettings settings={settings} onSave={handleSave} saving={saving} />
            )}
            {activeTab === "security" && (
              <SecuritySettings settings={settings} onSave={handleSave} saving={saving} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Component for General Settings
function GeneralSettings({ settings, onSave, saving }: SettingsSectionProps) {
  const [formData, setFormData] = useState({
    siteName: settings.siteName || "",
    siteDescription: settings.siteDescription || "",
    siteUrl: settings.siteUrl || "",
    siteLogo: settings.siteLogo || "",
    favicon: settings.favicon || "",
    resumeUrl: settings.resumeUrl || "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 p-6">
      <div>
        <h2 className="display-md text-foreground">General Information</h2>
        <p className="mt-2 caption text-muted-foreground">
          Basic information about your website.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <div className="space-y-2">
          <Label htmlFor="siteName" className="micro-cap text-muted-foreground">Site Name</Label>
          <Input
            className="min-h-11"
            type="text"
            id="siteName"
            value={formData.siteName}
            onChange={(e) => setFormData({ ...formData, siteName: e.target.value })}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="siteDescription" className="micro-cap text-muted-foreground">Site Description</Label>
          <Textarea
            id="siteDescription"
            rows={3}
            value={formData.siteDescription}
            onChange={(e) => setFormData({ ...formData, siteDescription: e.target.value })}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="siteUrl" className="micro-cap text-muted-foreground">Site URL</Label>
          <Input
            className="min-h-11"
            type="url"
            id="siteUrl"
            value={formData.siteUrl}
            onChange={(e) => setFormData({ ...formData, siteUrl: e.target.value })}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="siteLogo" className="micro-cap text-muted-foreground">Site Logo URL</Label>
          <Input
            className="min-h-11"
            type="url"
            id="siteLogo"
            value={formData.siteLogo}
            onChange={(e) => setFormData({ ...formData, siteLogo: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="favicon" className="micro-cap text-muted-foreground">Favicon URL</Label>
          <Input
            className="min-h-11"
            type="url"
            id="favicon"
            value={formData.favicon}
            onChange={(e) => setFormData({ ...formData, favicon: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="resumeUrl" className="micro-cap text-muted-foreground">Resume URL</Label>
          <Input
            className="min-h-11"
            type="url"
            id="resumeUrl"
            value={formData.resumeUrl}
            onChange={(e) => setFormData({ ...formData, resumeUrl: e.target.value })}
            placeholder="https://...blob.vercel-storage.com/.../resume.pdf"
          />
          <p className="caption text-ink-mute">
            Upload the PDF in Media Library, then paste its URL here. Powers the
            &quot;Download Resume&quot; button on the About section.
          </p>
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" variant="solid" size="cta" disabled={saving}>
          {saving && <Loader2 className="animate-spin" aria-hidden />}
          {saving ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}

// Placeholder components for other settings sections
function ContactSettings({}: SettingsSectionProps) {
  return (
    <div className="p-6">
      <h2 className="display-md text-foreground">Contact Settings</h2>
      <p className="mt-2 caption text-muted-foreground">
        Contact information and social media links.
      </p>
      <div className="mt-8 border border-dashed border-border p-6 micro-cap text-muted-foreground">
        Contact settings form would go here...
      </div>
    </div>
  );
}

function AnalyticsSettings({}: SettingsSectionProps) {
  return (
    <div className="p-6">
      <h2 className="display-md text-foreground">Analytics Settings</h2>
      <p className="mt-2 caption text-muted-foreground">
        Configure analytics and tracking.
      </p>
      <div className="mt-8 border border-dashed border-border p-6 micro-cap text-muted-foreground">
        Analytics settings form would go here...
      </div>
    </div>
  );
}

function AppearanceSettings({}: SettingsSectionProps) {
  return (
    <div className="p-6">
      <h2 className="display-md text-foreground">Appearance Settings</h2>
      <p className="mt-2 caption text-muted-foreground">
        Customize the look and feel of your site.
      </p>
      <div className="mt-8 border border-dashed border-border p-6 micro-cap text-muted-foreground">
        Appearance settings form would go here...
      </div>
    </div>
  );
}

function FeaturesSettings({}: SettingsSectionProps) {
  return (
    <div className="p-6">
      <h2 className="display-md text-foreground">Feature Settings</h2>
      <p className="mt-2 caption text-muted-foreground">
        Enable or disable site features.
      </p>
      <div className="mt-8 border border-dashed border-border p-6 micro-cap text-muted-foreground">
        Feature settings form would go here...
      </div>
    </div>
  );
}

function SecuritySettings({}: SettingsSectionProps) {
  return (
    <div className="p-6">
      <h2 className="display-md text-foreground">Security Settings</h2>
      <p className="mt-2 caption text-muted-foreground">
        Manage security and maintenance settings.
      </p>
      <div className="mt-8 border border-dashed border-border p-6 micro-cap text-muted-foreground">
        Security settings form would go here...
      </div>
    </div>
  );
}
