import { useState } from "react";
import {
  loginUser,
  registerUser,
  saveAuth,
  type AuthUser,
} from "../lib/api";

interface Props {
  onSuccess: (user: AuthUser) => void;
  onClose: () => void;
}

export default function AuthForm({ onSuccess, onClose }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const auth =
        mode === "register"
          ? await registerUser(name.trim(), email.trim(), password)
          : await loginUser(email.trim(), password);
      saveAuth(auth);
      onSuccess(auth.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-line bg-ink px-4 py-3 text-cream placeholder:text-sand/60 outline-none focus:border-gold";

  return (
    <div className="animate-fade-up mx-auto max-w-md rounded-2xl border border-line bg-card p-8">
      <div className="flex items-start justify-between">
        <h2 className="font-display text-3xl text-cream">
          {mode === "login" ? "Sign in" : "Create account"}
        </h2>
        <button
          onClick={onClose}
          className="text-sand transition hover:text-cream"
          aria-label="Close"
        >
          ✕
        </button>
      </div>
      <p className="mt-2 text-sm text-sand">
        {mode === "login"
          ? "Sign in to hold seats for a show."
          : "Create an account to hold seats for a show."}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {mode === "register" && (
          <input
            className={inputClass}
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        )}
        <input
          className={inputClass}
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <div className="relative">
        <input
          className={`${inputClass} pr-16`}
          type={showPassword ? "text" : "password"}
          placeholder={
            mode === "register" ? "Password (at least 8 characters)" : "Password"
          }
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={mode === "register" ? 8 : 1}
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-sand transition hover:text-gold"
          aria-label={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? "Hide" : "Show"}
        </button>
      </div>

        {error && (
          <div className="rounded-lg border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-gold px-6 py-3 font-semibold text-ink transition hover:bg-goldsoft disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading
            ? "Please wait…"
            : mode === "login"
              ? "Sign in"
              : "Create account"}
        </button>
      </form>

      <button
        onClick={() => {
          setMode(mode === "login" ? "register" : "login");
          setError("");
        }}
        className="mt-5 text-sm text-sand transition hover:text-gold"
      >
        {mode === "login"
          ? "New here? Create an account"
          : "Already have an account? Sign in"}
      </button>
    </div>
  );
}