import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  useRedirectBrowserBack,
  useReplaceCurrentHistoryEntry,
} from "../hooks/useRedirectBrowserBack";
import { LoaderCircle, CheckCircle } from "lucide-react";
import api from "../api/axios";
import BrandLogo from "../components/BrandLogo";
import AuthShell from "../components/AuthShell";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { dispatchWalletBalanceRefresh } from "../utils/walletBalance";

export default function PaymentSuccess() {
  useDocumentTitle("Payment");
  const [params] = useSearchParams();
  const reference = params.get("reference") || params.get("trxref") || params.get("referenceCode");
  const gateway = params.get("gateway") || "paystack";
  const providerLabel = gateway === "palmpay" ? "PalmPay" : "Paystack";
  const [status, setStatus] = useState("verifying");
  const [message, setMessage] = useState("");
  const isLoggedIn = Boolean(localStorage.getItem("token"));
  const exitPath = isLoggedIn ? "/wallet" : "/login";

  useReplaceCurrentHistoryEntry();
  useRedirectBrowserBack(exitPath, true);

  useEffect(() => {
    if (!reference) {
      setStatus("error");
      setMessage("No payment reference found.");
      return;
    }

    if (!isLoggedIn) {
      setStatus("pending");
      setMessage(
        `Payment received. Log in and open Wallet — if your balance is not updated yet, wait a moment for ${providerLabel} confirmation.`,
      );
      return;
    }

    const verify = async () => {
      try {
        await api.post(
          "/deposits/verify",
          { reference },
          { skipAuthRedirect: true },
        );
        setStatus("success");
        setMessage("Payment verified! Your wallet has been funded.");
        dispatchWalletBalanceRefresh();
      } catch (err) {
        const apiMessage = err.response?.data?.message;
        if (err.response?.status === 401) {
          setStatus("pending");
          setMessage(
            `Could not verify while logged out. Log in and check your Wallet — funding may still complete via ${providerLabel}.`,
          );
        } else if (apiMessage === "Deposit already verified") {
          setStatus("success");
          setMessage("Payment already credited to your wallet.");
          dispatchWalletBalanceRefresh();
        } else {
          setStatus("pending");
          setMessage(
            apiMessage ||
              "We could not confirm instantly. Check your Wallet shortly — successful payments are credited automatically.",
          );
        }
      }
    };

    verify();
  }, [reference, isLoggedIn, providerLabel]);

  return (
    <AuthShell>
      <div className="auth-card bg-white w-full max-w-md p-8 rounded-3xl shadow-2xl text-center">
        <BrandLogo size="md" className="justify-center mb-6" />

        {status === "verifying" && (
          <>
            <LoaderCircle className="animate-spin mx-auto text-indigo-600 mb-4" size={48} />
            <h1 className="text-xl font-bold">Verifying payment...</h1>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle className="mx-auto text-green-600 mb-4" size={48} />
            <h1 className="text-xl font-bold text-green-700">Success!</h1>
            <p className="text-gray-600 mt-2">{message}</p>
          </>
        )}

        {(status === "error" || status === "pending") && (
          <>
            <h1 className="text-xl font-bold text-gray-800">
              {status === "error" ? "Payment issue" : "Almost there"}
            </h1>
            <p className="text-gray-600 mt-2">{message}</p>
            {reference && (
              <p className="text-xs text-gray-400 mt-3 break-all">Ref: {reference}</p>
            )}
          </>
        )}

        {status === "verifying" ? (
          <button
            type="button"
            disabled
            className="inline-block mt-6 bg-indigo-400 text-white px-6 py-3 rounded-xl cursor-not-allowed opacity-70"
          >
            Go to Wallet
          </button>
        ) : (
          <Link
            to={exitPath}
            replace
            className="inline-block mt-6 bg-indigo-600 text-white px-6 py-3 rounded-xl hover:bg-indigo-700"
          >
            {isLoggedIn ? "Go to Wallet" : "Log in"}
          </Link>
        )}
      </div>
    </AuthShell>
  );
}
