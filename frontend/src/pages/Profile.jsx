import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Camera, Landmark, LoaderCircle, Shield, User, Wallet } from "lucide-react";
import api from "../api/axios";
import InstallAppCard from "../components/InstallAppCard";
import NotificationPreferencesCard from "../components/NotificationPreferencesCard";
import Loader from "../components/Loader";
import { useToast } from "../context/ToastContext";
import ImageLightbox from "../components/ImageLightbox";
import {
  preloadImageUrl,
  profileImageUrl,
  resolveProfileImage,
  withCacheBust,
} from "../utils/media";
import "../styles/hubShell.css";

const TABS = [
  { id: "details", label: "Details" },
  { id: "security", label: "Security" },
  { id: "account", label: "Account" },
];

export default function Profile() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState("details");
  const [highlightPush, setHighlightPush] = useState(false);
  const [form, setForm] = useState({ name: "", username: "", phone: "" });
  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
    password: "",
    password_confirmation: "",
  });
  const [profileImage, setProfileImage] = useState(null);
  const [avatarSrc, setAvatarSrc] = useState(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { showToast } = useToast();
  const avatarSrcBeforeUploadRef = useRef(null);
  const avatarErrorRetriedRef = useRef(false);
  const fileInputRef = useRef(null);
  const nameInputRef = useRef(null);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam === "account") {
      setTab("account");
    }
    if (searchParams.get("enablePush") === "1") {
      setTab("account");
      setHighlightPush(true);
      requestAnimationFrame(() => {
        document.getElementById("notification-preferences")?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      const t = setTimeout(() => setHighlightPush(false), 8000);
      return () => clearTimeout(t);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!location.state?.focusName) {
      return;
    }

    setTab("details");

    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
      nameInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);

    return () => window.clearTimeout(timer);
  }, [location.state?.focusName]);

  useEffect(() => {
    api
      .get("/profile")
      .then((res) => {
        setForm({
          name: res.data.name,
          username: res.data.username,
          phone: res.data.phone,
        });
        setProfileImage(res.data.profile_image);
        setAvatarSrc(resolveProfileImage(res.data));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const res = await api.put("/profile", form);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      showToast("Profile updated successfully.");
    } catch (err) {
      showToast(err.response?.data?.message || "Update failed.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setSavingPassword(true);

    try {
      const res = await api.post("/profile/password", passwordForm);
      if (res.data.token) {
        localStorage.setItem("token", res.data.token);
      }
      if (res.data.user) {
        localStorage.setItem("user", JSON.stringify(res.data.user));
      }
      setPasswordForm({
        current_password: "",
        password: "",
        password_confirmation: "",
      });
      showToast(res.data.message || "Password updated successfully.");
    } catch (err) {
      const errors = err.response?.data?.errors;
      showToast(
        errors
          ? Object.values(errors).flat()[0]
          : err.response?.data?.message || "Password update failed.",
        "error",
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const syncUserProfileImage = (profileImagePath, profileImageUrlValue) => {
    try {
      const raw = localStorage.getItem("user");
      if (!raw) return;
      const user = JSON.parse(raw);
      user.profile_image = profileImagePath;
      user.profile_image_url = profileImageUrlValue;
      localStorage.setItem("user", JSON.stringify(user));
    } catch {
      /* ignore */
    }
  };

  const handleImage = async (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    avatarSrcBeforeUploadRef.current = avatarSrc;
    const localPreview = URL.createObjectURL(file);
    setAvatarSrc(localPreview);
    setUploading(true);

    const formData = new FormData();
    formData.append("image", file);

    let uploadedUrl = null;

    try {
      const res = await api.post("/profile/image", formData);
      const path = res.data.profile_image;
      uploadedUrl = res.data.profile_image_url || profileImageUrl(path);

      if (!path || !uploadedUrl) {
        throw new Error("Invalid upload response");
      }

      setProfileImage(path);
      await preloadImageUrl(uploadedUrl);

      URL.revokeObjectURL(localPreview);
      const displayUrl = withCacheBust(uploadedUrl);
      avatarErrorRetriedRef.current = false;
      setAvatarSrc(displayUrl);
      syncUserProfileImage(path, uploadedUrl);
      showToast("Profile image updated.");
    } catch (err) {
      URL.revokeObjectURL(localPreview);
      const fallback =
        avatarSrcBeforeUploadRef.current ?? resolveProfileImage({ profile_image: profileImage });
      setAvatarSrc(fallback);

      const apiMsg = err.response?.data?.message;
      const validation = err.response?.data?.errors?.image?.[0];
      if (uploadedUrl && !err.response) {
        showToast(
          "Photo uploaded but preview failed. Run storage:link on the server or check APP_URL.",
          "error",
        );
      } else {
        showToast(validation || apiMsg || err.message || "Upload failed.", "error");
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleAvatarError = () => {
    const fallback = resolveProfileImage({ profile_image: profileImage });
    if (!fallback) return;

    if (!avatarErrorRetriedRef.current) {
      avatarErrorRetriedRef.current = true;
      setAvatarSrc(withCacheBust(fallback));
      return;
    }

    showToast("Could not load profile photo. Run php artisan storage:link on the API server.", "error");
  };

  if (loading) {
    return <Loader text="Loading profile..." />;
  }

  const displayName = form.name?.trim() || "Your profile";
  const handle = form.username ? `@${form.username}` : "";

  return (
    <div className="games-hub">
      <ImageLightbox
        open={lightboxOpen}
        src={avatarSrc}
        alt={`${form.name || "Your"} profile photo`}
        onClose={() => setLightboxOpen(false)}
      />

      <div className="hub-hero">
        <div className="hub-hero-profile-row">
          {avatarSrc ? (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="hub-hero-avatar ring-0 hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-white/50"
              title="View profile photo"
            >
              <img src={avatarSrc} alt="" onError={handleAvatarError} />
            </button>
          ) : (
            <div className="hub-hero-avatar">
              <span className="hub-hero-avatar-fallback">{form.name?.charAt(0) || "?"}</span>
            </div>
          )}
          <div className="min-w-0">
            <p className="hub-hero-label">Profile</p>
            <p className="text-xl font-bold truncate">{displayName}</p>
            {handle && <p className="hub-hero-sub text-sm">{handle}</p>}
          </div>
        </div>
      </div>

      <div className="hub-quick-row">
        <button
          type="button"
          className="hub-quick-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          <span className="hub-quick-icon">
            <Camera size={22} />
          </span>
          {uploading ? "Uploading…" : "Photo"}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/jpg,image/webp,image/*"
          className="hidden"
          onChange={handleImage}
          disabled={uploading}
        />
        <Link to="/wallet" className="hub-quick-btn">
          <span className="hub-quick-icon">
            <Wallet size={22} />
          </span>
          Wallet
        </Link>
        <Link to="/bank-accounts" className="hub-quick-btn">
          <span className="hub-quick-icon">
            <Landmark size={22} />
          </span>
          Banks
        </Link>
      </div>

      <div className="games-hub-tabs cols-3">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`games-hub-tab ${tab === item.id ? "active" : ""}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="games-hub-list hub-form-panel">
        {tab === "details" && (
          <form onSubmit={handleSubmit}>
            <p className="hub-inline-note">
              Your <strong>full name</strong> must match your bank account (as shown by your bank)
              before you can add an account for withdrawals.
            </p>
            <div className="hub-field">
              <label className="hub-field-label" htmlFor="profile-name">
                Full name
              </label>
              <input
                ref={nameInputRef}
                id="profile-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="hub-field">
              <label className="hub-field-label" htmlFor="profile-username">
                Username
              </label>
              <input
                id="profile-username"
                type="text"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                required
              />
            </div>
            <div className="hub-field">
              <label className="hub-field-label" htmlFor="profile-phone">
                Phone
              </label>
              <input
                id="profile-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="hub-btn-primary flex items-center justify-center gap-2"
            >
              {saving && <LoaderCircle className="animate-spin" size={18} />}
              Save changes
            </button>
          </form>
        )}

        {tab === "security" && (
          <form onSubmit={handlePasswordSubmit}>
            <p className="hub-inline-note flex items-start gap-2">
              <Shield size={16} className="shrink-0 mt-0.5" aria-hidden />
              Use a strong password you do not reuse on other sites.
            </p>
            <div className="hub-field">
              <label className="hub-field-label" htmlFor="current-password">
                Current password
              </label>
              <input
                id="current-password"
                type="password"
                value={passwordForm.current_password}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, current_password: e.target.value })
                }
                required
              />
            </div>
            <div className="hub-field">
              <label className="hub-field-label" htmlFor="new-password">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                value={passwordForm.password}
                onChange={(e) => setPasswordForm({ ...passwordForm, password: e.target.value })}
                minLength={8}
                required
              />
            </div>
            <div className="hub-field">
              <label className="hub-field-label" htmlFor="confirm-password">
                Confirm new password
              </label>
              <input
                id="confirm-password"
                type="password"
                value={passwordForm.password_confirmation}
                onChange={(e) =>
                  setPasswordForm({
                    ...passwordForm,
                    password_confirmation: e.target.value,
                  })
                }
                minLength={8}
                required
              />
            </div>
            <button
              type="submit"
              disabled={savingPassword}
              className="hub-btn-primary flex items-center justify-center gap-2"
            >
              {savingPassword && <LoaderCircle className="animate-spin" size={18} />}
              Update password
            </button>
          </form>
        )}

        {tab === "account" && (
          <>
            <NotificationPreferencesCard highlightPush={highlightPush} />
            <div className="mb-4 [&_.rounded-2xl]:rounded-xl [&_.shadow]:shadow-none [&_.border]:border-[var(--gh-card-border)]">
              <InstallAppCard />
            </div>
            <div className="hub-panel-danger">
              <h2 className="text-base font-bold text-red-700 dark:text-red-400 mb-2 flex items-center gap-2">
                <User size={18} aria-hidden />
                Delete account
              </h2>
              <p className="text-sm hub-inline-note mb-3">
                Remove your SpinLuck account and personal data. Required for app store policies —
                you can also use this when you install our mobile app.
              </p>
              <Link
                to="/delete-account"
                className="inline-block text-sm font-bold text-red-600 dark:text-red-400 hover:underline"
              >
                Go to account deletion →
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
