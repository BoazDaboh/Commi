import { Suspense } from "react";
import AccountForm from "@/components/AccountForm";

export default function LoginPage() { return <Suspense fallback={null}><AccountForm /></Suspense>; }
