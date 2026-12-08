import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { getProfile, updateProfile, changePassword } from "@/services/authservice.js";
import { clearAuth } from "@/utils/auth.js";

export default function Profile() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getProfile().then(data => { if (active) setProfile(data); })
      .catch(err => { if (active) setError(err.response?.data?.message || err.message); });
    return () => { active = false; };
  }, []);
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const updated = await updateProfile({ name: profile.name.trim(), email: profile.email.trim() });
      setProfile(updated);
      toast.success("Profile updated");
    } catch (err) { toast.error(err.response?.data?.message || err.message); }
    finally { setBusy(false); }
  }
  async function updatePassword(event) {
    event.preventDefault();
    if (passwords.confirm !== passwords.newPassword) return toast.error("The new passwords must match");
    setBusy(true);
    try {
      await changePassword(passwords.currentPassword, passwords.newPassword);
      clearAuth();
      toast.success("Password changed. Sign in with your new password.");
      navigate("/login", { replace: true });
    } catch (err) { toast.error(err.response?.data?.message || err.message); }
    finally { setBusy(false); }
  }
  const card = "grid gap-3 rounded-xl border border-[#E5E1D8] bg-white p-5";
  const input = "block w-full rounded border border-[#E5E1D8] p-2";
  const button = "justify-self-start rounded-lg bg-[#171717] text-white px-4 py-2";
  return <main className="min-h-screen bg-[#F7F5F0] p-5 font-ui">
    <Link to="/dashboard" className="text-[#6B6B6B]">← Back to Dashboard</Link>
    <h1 className="my-4 font-display text-3xl font-bold">My Profile</h1>
    {error ? <p role="alert">{error}</p> : !profile ? <p>Loading profile…</p> : <div className="grid gap-4 max-w-xl">
      <form className={card} onSubmit={save}>
        <p>Role · {profile.role.replaceAll("_", " ")}</p>
        <label>Name<input required autoComplete="name" className={input} value={profile.name} onChange={e => setProfile({ ...profile, name: e.target.value })} /></label>
        <label>Email<input type="email" required autoComplete="email" className={input} value={profile.email} onChange={e => setProfile({ ...profile, email: e.target.value })} /></label>
        <button className={button} disabled={busy}>Save profile</button>
      </form>
      <form className={card} onSubmit={updatePassword}>
        <h2 className="font-display text-xl font-semibold">Change password</h2>
        {Object.entries({ currentPassword: "Current password", newPassword: "New password", confirm: "Confirm new password" }).map(([key, label]) =>
          <label key={key}>{label}<input required type="password" className={input} minLength={key === "currentPassword" ? undefined : 8}
            autoComplete={key === "currentPassword" ? "current-password" : "new-password"} value={passwords[key]}
            onChange={e => setPasswords({ ...passwords, [key]: e.target.value })} /></label>)}
        <p className="text-sm text-[#6B6B6B]">Use at least 8 characters. Changing your password signs you out on all devices.</p>
        <button className={button} disabled={busy}>Change password</button>
      </form>
    </div>}
  </main>;
}
