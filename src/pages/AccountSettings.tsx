import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { FadeIn } from "@/components/AnimationUtils";
import { motion } from "framer-motion";
import { useState, useEffect, useCallback } from "react";
import { User, Mail, Phone, GraduationCap, MapPin, Camera, Save, Shield } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import {
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useDeactivateAccountMutation,
} from "@/lib/api/endpoints/auth";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/lib/constants";
import type { ApiError } from "@/types";

export default function AccountSettings() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const updateProfile = useUpdateProfileMutation();
  const changePassword = useChangePasswordMutation();
  const deactivateAccount = useDeactivateAccountMutation();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [institution, setInstitution] = useState("");
  const [location, setLocation] = useState("");
  const [bio, setBio] = useState("");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.full_name || "");
      setEmail(user.email || "");
      setPhone("");
      setInstitution(user.institution || "");
      setLocation("");
      setBio(user.bio || "");
    }
  }, [user]);

  const handleSave = useCallback(() => {
    updateProfile.mutate(
      {
        full_name: name,
        institution: institution || undefined,
        bio: bio || undefined,
      },
      {
        onSuccess: () => {
          setEditing(false);
          toast({ title: "Profile updated", description: "Your changes have been saved." });
        },
        onError: (error: ApiError) => {
          toast({ variant: "destructive", title: "Update failed", description: error.message });
        },
      }
    );
  }, [name, institution, bio, updateProfile, toast]);

  const handleDeactivate = useCallback(() => {
    deactivateAccount.mutate(undefined, {
      onSuccess: () => {
        navigate(ROUTES.LOGIN);
      },
      onError: (error: ApiError) => {
        toast({ variant: "destructive", title: "Failed", description: error.message });
      },
    });
  }, [deactivateAccount, navigate, toast]);

  const initials = user?.full_name?.charAt(0)?.toUpperCase() || "A";

  const fields = [
    { label: "Full Name", value: name, setter: setName, icon: User },
    { label: "Email", value: email, setter: setEmail, icon: Mail },
    { label: "Phone", value: phone, setter: setPhone, icon: Phone },
    { label: "Institution", value: institution, setter: setInstitution, icon: GraduationCap },
    { label: "Location", value: location, setter: setLocation, icon: MapPin },
  ];

  return (
    <AppLayout>
      <div className="p-5 lg:p-6 max-w-2xl mx-auto space-y-6">
        <FadeIn>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-display font-bold text-foreground">Account Settings</h1>
              <p className="text-xs text-muted-foreground mt-0.5">Manage your profile and preferences</p>
            </div>
            <Button
              variant={editing ? "premium" : "outline"}
              size="default"
              onClick={() => {
                if (editing) handleSave();
                else setEditing(true);
              }}
              disabled={updateProfile.isPending}
            >
              {editing ? <><Save className="h-3.5 w-3.5" /> {updateProfile.isPending ? "Saving..." : "Save Changes"}</> : "Edit Profile"}
            </Button>
          </div>
        </FadeIn>

        {/* Avatar */}
        <FadeIn delay={0.1}>
          <div className="flex items-center gap-4 rounded-sm border border-border bg-card p-4">
            <div className="relative">
              <div className="h-16 w-16 rounded-sm bg-primary/10 flex items-center justify-center text-primary font-display text-xl font-bold">
                {initials}
              </div>
              {editing && (
                <button className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                  <Camera className="h-3 w-3" />
                </button>
              )}
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-foreground">{name}</h2>
              <p className="text-xs text-muted-foreground">{email}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {user?.created_at ? `Member since ${new Date(user.created_at).toLocaleDateString("en-US", { month: "long", year: "numeric" })}` : ""}
              </p>
            </div>
          </div>
        </FadeIn>

        {/* Fields */}
        <FadeIn delay={0.2}>
          <div className="rounded-sm border border-border bg-card divide-y divide-border">
            {fields.map((field) => (
              <div key={field.label} className="flex items-center gap-3 px-4 py-3">
                <field.icon className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] text-muted-foreground">{field.label}</p>
                  {editing ? (
                    <input
                      type="text"
                      value={field.value}
                      onChange={(e) => field.setter(e.target.value)}
                      className="w-full h-7 rounded-sm border border-input bg-secondary/50 px-2 text-[13px] text-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 mt-0.5"
                    />
                  ) : (
                    <p className="text-[13px] text-foreground">{field.value}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </FadeIn>

        {/* Bio */}
        <FadeIn delay={0.25}>
          <div className="rounded-sm border border-border bg-card p-4">
            <p className="text-[11px] text-muted-foreground mb-1.5">Bio</p>
            {editing ? (
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={2}
                className="w-full rounded-sm border border-input bg-secondary/50 p-2 text-[13px] text-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 resize-none"
              />
            ) : (
              <p className="text-[13px] text-foreground">{bio}</p>
            )}
          </div>
        </FadeIn>

        {/* Security */}
        <FadeIn delay={0.3}>
          <div className="rounded-sm border border-border bg-card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              <h3 className="font-display font-semibold text-xs text-foreground">Security</h3>
            </div>
            <div className="space-y-2">
              <button className="w-full flex items-center justify-between rounded-sm px-3 py-2 text-[13px] text-foreground bg-secondary/50 hover:bg-secondary transition-colors">
                <span>Change Password</span>
                <span className="text-[11px] text-muted-foreground">Last changed 30 days ago</span>
              </button>
              <button className="w-full flex items-center justify-between rounded-sm px-3 py-2 text-[13px] text-foreground bg-secondary/50 hover:bg-secondary transition-colors">
                <span>Two-Factor Authentication</span>
                <span className="text-[11px] text-muted-foreground">{user?.is_2fa_enabled ? "Enabled" : "Not enabled"}</span>
              </button>
            </div>
          </div>
        </FadeIn>

        {/* Danger Zone */}
        <FadeIn delay={0.35}>
          <div className="rounded-sm border border-destructive/30 bg-destructive/5 p-4">
            <h3 className="font-display font-semibold text-xs text-destructive mb-2">Danger Zone</h3>
            <p className="text-[11px] text-muted-foreground mb-3">Once you delete your account, there is no going back.</p>
            <Button variant="destructive" size="sm" onClick={handleDeactivate} disabled={deactivateAccount.isPending}>
              {deactivateAccount.isPending ? "Deleting..." : "Delete Account"}
            </Button>
          </div>
        </FadeIn>
      </div>
    </AppLayout>
  );
}
