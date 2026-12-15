import Link from "next/link";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import AuthCard from "@/components/layout/AuthCard";

export const metadata = { title: "Forgot password | eFarm" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot your password?"
      subtitle="Enter your email and we will send you a link to choose a new one."
      footer={<>Remembered it? <Link href="/login" className="font-semibold text-primary-600 hover:underline">Sign in</Link></>}
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
