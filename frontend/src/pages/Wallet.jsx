import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownToLine, History, Landmark, LoaderCircle, Plus } from "lucide-react";
import CopyableTransferField from "../components/CopyableTransferField";
import PalmpayTransferExpiry, {
  palmpayTransferExpiresAt,
} from "../components/PalmpayTransferExpiry";
import {
  formatAmountForBankCopy,
  formatPalmPayAccountNameDisplay,
} from "../utils/copyToClipboard";
import api from "../api/axios";
import Loader from "../components/Loader";
import PaginationBar, { parsePaginated } from "../components/PaginationBar";
import HubLedgerCard from "../components/hub/HubLedgerCard";
import { BankNameMatchCallout } from "../components/hub/BankNameMatchCallout";
import { formatNaira, getUser, isAdmin } from "../utils/gameConstants";
import { useToast } from "../context/ToastContext";
import { dispatchWalletBalanceRefresh, publishWalletBalance } from "../utils/walletBalance";
import {
  WALLET_BALANCE_UPDATED_EVENT,
  WALLET_LEDGER_REFRESH_EVENT,
} from "../utils/walletBalance";
import { redirectToPalmPayCheckout } from "../utils/palmpayCheckout";
import {
  depositQuoteFromConfig,
  formatDepositFeeHint,
  formatWithdrawFeeLine,
  withdrawalTotalDebit,
} from "../utils/paymentFees";
import {
  readPaymentConfigCache,
  writePaymentConfigCache,
} from "../utils/paymentConfigCache";
import "../styles/hubShell.css";

const PER_PAGE = 10;

export default function Wallet() {
  const { showToast } = useToast();
  const [wallet, setWallet] = useState(null);
  const [walletTab, setWalletTab] = useState("deposits");
  const [depositsPage, setDepositsPage] = useState(1);
  const [withdrawalsPage, setWithdrawalsPage] = useState(1);
  const [deposits, setDeposits] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [depositsMeta, setDepositsMeta] = useState({ page: 1, lastPage: 1, total: 0 });
  const [withdrawalsMeta, setWithdrawalsMeta] = useState({ page: 1, lastPage: 1, total: 0 });
  const [listsLoading, setListsLoading] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [showFund, setShowFund] = useState(false);
  const [amount, setAmount] = useState("");
  const [fundAmount, setFundAmount] = useState("");
  const [bankAccounts, setBankAccounts] = useState([]);
  const [selectedBank, setSelectedBank] = useState("");
  const [loading, setLoading] = useState(false);
  const [fundingGateway, setFundingGateway] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [initialLoading, setInitialLoading] = useState(true);
  const cachedPaymentConfig = readPaymentConfigCache();
  const [paymentConfig, setPaymentConfig] = useState(cachedPaymentConfig);
  const [paymentConfigLoading, setPaymentConfigLoading] = useState(!cachedPaymentConfig);
  const [paymentConfigError, setPaymentConfigError] = useState(false);
  const [profileName, setProfileName] = useState(() => getUser()?.name ?? "");
  const [palmpayTransfer, setPalmpayTransfer] = useState(null);
  const [palmpayTransferExpired, setPalmpayTransferExpired] = useState(false);
  const [verifyingTransfer, setVerifyingTransfer] = useState(false);
  const [withdrawQuote, setWithdrawQuote] = useState(null);
  const palmpayTransferSuccessHandledRef = useRef(false);
  const palmpayBaselineAvailableRef = useRef(null);

  const closePalmpayTransferModal = useCallback(() => {
    setPalmpayTransfer(null);
    setPalmpayTransferExpired(false);
    setVerifyingTransfer(false);
  }, []);

  const fetchWallet = useCallback(
    async ({
      depositsPageNum = depositsPage,
      withdrawalsPageNum = withdrawalsPage,
      silent = false,
    } = {}) => {
      if (!silent) {
        setListsLoading(true);
      }

      try {
        const res = await api.get("/wallet", {
          params: {
            per_page: PER_PAGE,
            deposits_page: depositsPageNum,
            withdrawals_page: withdrawalsPageNum,
            _fresh: Date.now(),
          },
        });

        const { rows: depositRows, meta: depositMeta } = parsePaginated(res.data.deposits);
        const { rows: withdrawalRows, meta: withdrawalMeta } = parsePaginated(
          res.data.withdrawals,
        );

        setWallet((prev) => {
          const next = {
            balance: res.data.balance,
            locked_balance: res.data.locked_balance,
            available_balance: res.data.available_balance,
          };

          if (
            prev &&
            Number(prev.available_balance) === Number(next.available_balance) &&
            Number(prev.balance) === Number(next.balance) &&
            Number(prev.locked_balance) === Number(next.locked_balance)
          ) {
            return prev;
          }

          return next;
        });
        setDeposits(depositRows);
        setWithdrawals(withdrawalRows);
        setDepositsMeta(depositMeta);
        setWithdrawalsMeta(withdrawalMeta);
        setDepositsPage(depositMeta.page);
        setWithdrawalsPage(withdrawalMeta.page);

        return {
          depositRows,
          balance: res.data.balance,
          locked_balance: res.data.locked_balance,
          available_balance: res.data.available_balance,
        };
      } catch (err) {
        console.error(err);
        return null;
      } finally {
        setListsLoading(false);
      }
    },
    [depositsPage, withdrawalsPage],
  );

  const fetchWalletRef = useRef(fetchWallet);
  fetchWalletRef.current = fetchWallet;
  const depositsPageRef = useRef(depositsPage);
  depositsPageRef.current = depositsPage;
  const withdrawalsPageRef = useRef(withdrawalsPage);
  withdrawalsPageRef.current = withdrawalsPage;

  useEffect(() => {
    const onBalanceUpdated = (event) => {
      const detail = event.detail;
      if (!detail || typeof detail !== "object") {
        return;
      }

      setWallet((prev) => {
        if (!prev) {
          return prev;
        }

        const next = {
          ...prev,
          balance: detail.balance ?? prev.balance,
          locked_balance: detail.locked_balance ?? prev.locked_balance,
          available_balance: detail.available_balance ?? prev.available_balance,
        };

        if (
          Number(prev.available_balance) === Number(next.available_balance) &&
          Number(prev.balance) === Number(next.balance) &&
          Number(prev.locked_balance) === Number(next.locked_balance)
        ) {
          return prev;
        }

        return next;
      });
    };

    const onLedgerRefresh = () => {
      void fetchWalletRef.current({
        depositsPageNum: depositsPageRef.current,
        withdrawalsPageNum: withdrawalsPageRef.current,
        silent: true,
      });
    };

    window.addEventListener(WALLET_BALANCE_UPDATED_EVENT, onBalanceUpdated);
    window.addEventListener(WALLET_LEDGER_REFRESH_EVENT, onLedgerRefresh);

    return () => {
      window.removeEventListener(WALLET_BALANCE_UPDATED_EVENT, onBalanceUpdated);
      window.removeEventListener(WALLET_LEDGER_REFRESH_EVENT, onLedgerRefresh);
    };
  }, []);

  const fetchBankAccounts = async () => {
    try {
      const res = await api.get("/bank-accounts");
      setBankAccounts(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const submitWithdrawal = async () => {
    setError("");
    setSuccess("");

    if (!selectedBank) {
      setError("Please select a bank account");
      return;
    }

    if (!amount) {
      setError("Please enter an amount");
      return;
    }

    const totalNeeded = withdrawalTotalDebit(withdrawQuote) || Number(amount);

    if (Number(wallet?.available_balance ?? 0) < totalNeeded) {
      setError("Insufficient balance for this withdrawal and processing fee.");
      return;
    }

    try {
      setLoading(true);

      await api.post("/withdrawals", {
        bank_account_id: selectedBank,
        amount,
      });

      await fetchWallet({ depositsPageNum: 1, withdrawalsPageNum: 1 });
      const payoutLabel =
        paymentConfig?.withdrawals?.gateway === "palmpay" ? "PalmPay" : "Paystack";
      const msg =
        payoutLabel === "Paystack"
          ? "Withdrawal submitted. Funds are locked while Paystack processes your payout — usually minutes after merchant approval."
          : `Withdrawal submitted. ${payoutLabel} will send funds to your bank shortly.`;
      setSuccess(msg);
      showToast(msg);
      setAmount("");
      setSelectedBank("");

      setTimeout(() => {
        setShowWithdraw(false);
        setSuccess("");
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to submit withdrawal");
    } finally {
      setLoading(false);
    }
  };

  const submitFund = async (gateway, palmpayMethod = null) => {
    setError("");

    if (!fundAmount || Number(fundAmount) < 100) {
      setError("Minimum deposit is ₦100");
      return;
    }

    let redirecting = false;
    const fundingKey =
      gateway === "palmpay" && palmpayMethod ? `palmpay:${palmpayMethod}` : gateway;

    try {
      setFundingGateway(fundingKey);

      const payload = {
        amount: fundAmount,
        gateway,
      };

      if (gateway === "palmpay" && palmpayMethod) {
        payload.palmpay_method = palmpayMethod;
      }

      const res = await api.post("/deposits/initialize", payload);

      const isBankTransfer =
        gateway === "palmpay" &&
        (palmpayMethod === "bank_transfer" ||
          res.data?.palmpay_method === "bank_transfer");

      if (isBankTransfer) {
        const va = res.data?.data?.virtualAccount;
        const reference = res.data?.data?.reference;

        if (!va?.accountNumber || !reference) {
          setError("Could not get bank transfer details from PalmPay.");
          return;
        }

        setShowFund(false);
        setPalmpayTransferExpired(false);
        palmpayTransferSuccessHandledRef.current = false;
        palmpayBaselineAvailableRef.current = Number(
          wallet?.available_balance ?? wallet?.balance ?? 0,
        );
        setPalmpayTransfer({
          reference,
          checkoutUrl: res.data?.data?.checkoutUrl ?? null,
          virtualAccount: va,
          expiresAt: palmpayTransferExpiresAt(va),
        });
        return;
      }

      if (res.data?.gateway === "palmpay") {
        const checkoutUrl = res.data?.data?.checkoutUrl;

        if (!checkoutUrl) {
          setError("Could not initialize PalmPay checkout.");
          return;
        }

        redirecting = true;
        redirectToPalmPayCheckout(checkoutUrl);
        return;
      }

      const authUrl = res.data?.data?.authorization_url;

      if (authUrl) {
        redirecting = true;
        window.location.replace(authUrl);
      } else {
        setError("Could not initialize payment. Check Paystack configuration.");
      }
    } catch (err) {
      if (err.response?.status === 429) {
        setError(
          "Too many requests — wait about a minute, then try funding again. If this persists, refresh the page.",
        );
      } else {
        setError(err.response?.data?.message || "Failed to initialize payment");
      }
    } finally {
      if (!redirecting) {
        setFundingGateway(null);
      }
    }
  };

  /** Close modal but keep deposit pending — user may pay in their bank app. */
  const minimizePalmpayTransfer = () => {
    setPalmpayTransfer(null);
    setPalmpayTransferExpired(false);
    showToast("Pay in your bank app — we'll update your wallet when PalmPay confirms.", "success");
  };

  const cancelPalmpayDeposit = async () => {
    const reference = palmpayTransfer?.reference;
    setPalmpayTransfer(null);
    setPalmpayTransferExpired(false);

    if (!reference) {
      return;
    }

    try {
      await api.post("/deposits/cancel", { reference });
      await fetchWallet({
        depositsPageNum: depositsPage,
        withdrawalsPageNum: withdrawalsPage,
        silent: true,
      });
      showToast("Deposit cancelled.");
    } catch {
      showToast("Could not cancel — if you already paid, your wallet may still be credited.", "error");
    }
  };

  const handlePalmpayTransferExpired = () => {
    setPalmpayTransferExpired(true);
    setPalmpayTransfer(null);
  };

  const completePalmpayTransferSuccess = useCallback(
    (message, balancePayload) => {
      if (palmpayTransferSuccessHandledRef.current) {
        return;
      }

      palmpayTransferSuccessHandledRef.current = true;
      closePalmpayTransferModal();

      if (balancePayload && typeof balancePayload === "object") {
        publishWalletBalance(balancePayload);
      } else {
        dispatchWalletBalanceRefresh();
      }

      showToast(message || "Wallet funded successfully.", "success");
    },
    [closePalmpayTransferModal, showToast],
  );

  const isDepositSuccessStatus = (status) =>
    String(status ?? "")
      .trim()
      .toLowerCase() === "success";

  const depositRowForReference = (rows, reference) => {
    if (!reference || !Array.isArray(rows)) {
      return null;
    }

    return rows.find((row) => String(row.reference) === String(reference)) ?? null;
  };

  const balanceShowsTransferCredit = useCallback((availableBalance, expectedNet) => {
    const baseline = Number(palmpayBaselineAvailableRef.current ?? 0);
    const available = Number(availableBalance ?? 0);
    const credit = Number(expectedNet ?? 0);

    if (!Number.isFinite(credit) || credit <= 0) {
      return false;
    }

    return available >= baseline + credit - 0.02;
  }, []);

  const detectPalmpayTransferSettled = useCallback(
    async (reference, expectedNet) => {
      if (!reference || palmpayTransferSuccessHandledRef.current) {
        return false;
      }

      try {
        const balanceRes = await api.get("/wallet/balance", {
          params: { _fresh: Date.now() },
          timeout: 15000,
        });

        const balancePayload = balanceRes.data ?? {};
        const available = Number(
          balancePayload.available_balance ?? balancePayload.balance ?? 0,
        );

        if (balanceShowsTransferCredit(available, expectedNet)) {
          const snapshot = await fetchWallet({
            depositsPageNum: 1,
            withdrawalsPageNum: withdrawalsPage,
            silent: true,
          });

          completePalmpayTransferSuccess("Wallet funded successfully.", {
            balance: snapshot?.balance ?? balancePayload.balance,
            locked_balance: snapshot?.locked_balance ?? balancePayload.locked_balance,
            available_balance: snapshot?.available_balance ?? available,
          });
          return true;
        }
      } catch {
        // fall through to ledger check
      }

      const snapshot = await fetchWallet({
        depositsPageNum: 1,
        withdrawalsPageNum: withdrawalsPage,
        silent: true,
      });

      if (!snapshot) {
        return false;
      }

      const row = depositRowForReference(snapshot.depositRows, reference);

      if (isDepositSuccessStatus(row?.status)) {
        completePalmpayTransferSuccess("Wallet funded successfully.", {
          balance: snapshot.balance,
          locked_balance: snapshot.locked_balance,
          available_balance: snapshot.available_balance,
        });
        return true;
      }

      return false;
    },
    [
      balanceShowsTransferCredit,
      completePalmpayTransferSuccess,
      fetchWallet,
      withdrawalsPage,
    ],
  );

  const confirmPalmpayBankTransfer = async () => {
    const reference = palmpayTransfer?.reference;
    const expectedNet = palmpayTransfer?.virtualAccount?.walletCredit;
    if (!reference) {
      return;
    }

    setVerifyingTransfer(true);
    setError("");

    try {
      if (await detectPalmpayTransferSettled(reference, expectedNet)) {
        return;
      }

      const res = await api.post(
        "/deposits/verify",
        { reference },
        { timeout: 20000 },
      );

      if (await detectPalmpayTransferSettled(reference, expectedNet)) {
        return;
      }

      if (!palmpayTransferSuccessHandledRef.current) {
        completePalmpayTransferSuccess(
          res.data?.message || "Wallet funded successfully.",
        );
      }
    } catch (err) {
      if (await detectPalmpayTransferSettled(reference, expectedNet)) {
        return;
      }

      const pending = err.response?.status === 422;
      const msg =
        err.response?.data?.message ||
        (pending
          ? "Still waiting for PalmPay. Your balance will update automatically when the transfer is confirmed."
          : "Could not check payment. Try again in a moment.");

      showToast(msg, pending ? "success" : "error");
    } finally {
      setVerifyingTransfer(false);
    }
  };

  useEffect(() => {
    const reference = palmpayTransfer?.reference;
    const expectedNet = palmpayTransfer?.virtualAccount?.walletCredit;
    if (!reference || palmpayTransferExpired) {
      return;
    }

    const row = depositRowForReference(deposits, reference);
    if (isDepositSuccessStatus(row?.status)) {
      completePalmpayTransferSuccess("Wallet funded successfully.");
      return;
    }

    if (balanceShowsTransferCredit(wallet?.available_balance, expectedNet)) {
      void detectPalmpayTransferSettled(reference, expectedNet);
    }
  }, [
    deposits,
    wallet?.available_balance,
    palmpayTransfer?.reference,
    palmpayTransfer?.virtualAccount?.walletCredit,
    palmpayTransferExpired,
    completePalmpayTransferSuccess,
    balanceShowsTransferCredit,
    detectPalmpayTransferSettled,
  ]);

  useEffect(() => {
    const reference = palmpayTransfer?.reference;
    const expectedNet = palmpayTransfer?.virtualAccount?.walletCredit;
    if (!reference || palmpayTransferExpired) {
      return;
    }

    let cancelled = false;
    let verifyEvery = 0;
    const pollMs = 5_000;

    const tick = async () => {
      if (cancelled || palmpayTransferSuccessHandledRef.current) {
        return;
      }

      if (await detectPalmpayTransferSettled(reference, expectedNet)) {
        return;
      }

      verifyEvery += 1;
      if (verifyEvery % 3 !== 0) {
        return;
      }

      try {
        await api.post("/deposits/verify", { reference }, { timeout: 20000 });

        if (cancelled || palmpayTransferSuccessHandledRef.current) {
          return;
        }

        await detectPalmpayTransferSettled(reference, expectedNet);
      } catch {
        // pending at PalmPay — balance/ledger polling continues
      }
    };

    void tick();
    const interval = window.setInterval(tick, pollMs);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [
    palmpayTransfer?.reference,
    palmpayTransfer?.virtualAccount?.walletCredit,
    palmpayTransferExpired,
    detectPalmpayTransferSettled,
  ]);

  const fetchPaymentConfig = useCallback(async () => {
    setPaymentConfigLoading(true);
    setPaymentConfigError(false);

    try {
      const res = await api.get("/payments/config");
      setPaymentConfig(res.data);
      writePaymentConfigCache(res.data);
    } catch (err) {
      console.error(err);
      if (!readPaymentConfigCache()) {
        setPaymentConfigError(true);
      }
    } finally {
      setPaymentConfigLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.removeItem("spinluck-pending-deposit-ref");
      sessionStorage.removeItem("spinluck-wallet-fund-until");
    } catch {
      // ignore
    }

    let cancelled = false;

    api
      .get("/wallet/balance")
      .then((res) => {
        if (cancelled) {
          return;
        }

        setWallet({
          balance: res.data.balance,
          locked_balance: res.data.locked_balance,
          available_balance: res.data.available_balance,
        });
        setInitialLoading(false);
        publishWalletBalance({
          balance: res.data.balance,
          locked_balance: res.data.locked_balance,
          available_balance: res.data.available_balance,
        });
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) {
          setInitialLoading(false);
        }
      });

    fetchBankAccounts();
    fetchPaymentConfig();
    api
      .get("/profile")
      .then((res) => setProfileName(res.data.name ?? ""))
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [fetchPaymentConfig]);

  useEffect(() => {
    if (showFund && !paymentConfig && !paymentConfigLoading) {
      void fetchPaymentConfig();
    }
  }, [showFund, paymentConfig, paymentConfigLoading, fetchPaymentConfig]);


  useEffect(() => {
    if (!showWithdraw || !amount || Number(amount) < 100) {
      setWithdrawQuote(null);
      return;
    }

    const params = {
      type: "withdrawal",
      amount,
    };

    if (selectedBank) {
      params.bank_account_id = selectedBank;
    }

    let cancelled = false;

    api
      .get("/payments/quote", { params })
      .then((res) => {
        if (!cancelled) {
          setWithdrawQuote(res.data?.quote ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWithdrawQuote(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [showWithdraw, amount, selectedBank]);

  useEffect(() => {
    if (initialLoading) {
      return;
    }

    void fetchWallet({
      depositsPageNum: depositsPage,
      withdrawalsPageNum: withdrawalsPage,
    });
  }, [depositsPage, withdrawalsPage, initialLoading, fetchWallet]);

  const adminUser = isAdmin();

  if (initialLoading || !wallet) {
    return <Loader text="Loading wallet..." />;
  }

  const depositGateways = paymentConfig?.deposits?.gateways ?? [];
  const paystackEnabled = depositGateways.includes("paystack");
  const palmpayPayInMethods = paymentConfig?.deposits?.palmpay?.payin_methods ?? [];
  const palmpayEnabled = depositGateways.includes("palmpay");
  const fundOptionsReady = Boolean(paymentConfig) && !paymentConfigLoading;

  const list =
    walletTab === "deposits"
      ? deposits.map((row) => (
          <HubLedgerCard
            key={row.id}
            variant="deposit"
            amount={row.amount}
            subtitle={
              Number(row.provider_fee) > 0 ? `Fee ${formatNaira(row.provider_fee)}` : undefined
            }
            status={row.status}
            failureReason={row.failure_reason}
            createdAt={row.created_at}
          />
        ))
      : withdrawals.map((row) => (
          <HubLedgerCard
            key={row.id}
            variant="withdrawal"
            amount={row.amount}
            subtitle={
              Number(row.provider_fee) > 0
                ? `To bank · Fee ${formatNaira(row.provider_fee)}`
                : undefined
            }
            status={row.status}
            createdAt={row.created_at}
          />
        ));

  const meta = walletTab === "deposits" ? depositsMeta : withdrawalsMeta;
  const setPage = walletTab === "deposits" ? setDepositsPage : setWithdrawalsPage;
  const itemLabel = walletTab === "deposits" ? "deposits" : "withdrawals";

  return (
    <div className="games-hub">
      {success && (
        <div className="px-4 pt-3">
          <div className="hub-alert-success">{success}</div>
        </div>
      )}

      <div className="hub-hero">
        <p className="hub-hero-label">Available balance</p>
        <p className="hub-hero-balance">
          {formatNaira(wallet.available_balance ?? wallet.balance)}
        </p>
        {Number(wallet.locked_balance) > 0 && (
          <p className="hub-hero-sub">
            {formatNaira(wallet.locked_balance)} locked (pending withdrawal)
          </p>
        )}
      </div>

      {!adminUser && (
        <div className="hub-quick-row">
          <button
            type="button"
            className="hub-quick-btn"
            onClick={() => {
              setShowFund(true);
              setError("");
            }}
          >
            <span className="hub-quick-icon">
              <Plus size={22} />
            </span>
            Fund wallet
          </button>
          <button
            type="button"
            className="hub-quick-btn"
            onClick={() => {
              setShowWithdraw(true);
              setError("");
            }}
          >
            <span className="hub-quick-icon">
              <ArrowDownToLine size={22} />
            </span>
            Withdraw
          </button>
          <Link to="/bank-accounts" className="hub-quick-btn">
            <span className="hub-quick-icon">
              <Landmark size={22} />
            </span>
            Banks
          </Link>
          <Link to="/transactions" className="hub-quick-btn">
            <span className="hub-quick-icon">
              <History size={22} />
            </span>
            History
          </Link>
        </div>
      )}

      {adminUser && (
        <div className="games-hub-list">
          <div className="hub-alert-error" style={{ color: "#92400e", background: "#fef3c7" }}>
            Admin accounts cannot fund or withdraw. Use a player account for wallet actions.
          </div>
        </div>
      )}

      {!adminUser && (
        <>
          <div className="px-4 pb-2">
            <BankNameMatchCallout profileName={profileName} />
          </div>
          <div className="games-hub-tabs cols-2">
            <button
              type="button"
              className={`games-hub-tab ${walletTab === "deposits" ? "active" : ""}`}
              onClick={() => setWalletTab("deposits")}
            >
              Deposits
            </button>
            <button
              type="button"
              className={`games-hub-tab ${walletTab === "withdrawals" ? "active" : ""}`}
              onClick={() => setWalletTab("withdrawals")}
            >
              Withdrawals
            </button>
          </div>

          <div className="games-hub-list">
            {listsLoading && list.length === 0 ? (
              <p style={{ color: "var(--gh-muted)" }}>Loading…</p>
            ) : list.length === 0 ? (
              <div className="games-hub-empty">
                <p>No {itemLabel} yet.</p>
                {walletTab === "deposits" && (
                  <button
                    type="button"
                    className="games-hub-empty-cta"
                    onClick={() => setShowFund(true)}
                  >
                    Fund wallet
                  </button>
                )}
              </div>
            ) : (
              <>
                {list}
                <PaginationBar
                  page={meta.page}
                  lastPage={meta.lastPage}
                  total={meta.total}
                  itemLabel={itemLabel}
                  loading={listsLoading}
                  onPageChange={setPage}
                />
              </>
            )}
          </div>
        </>
      )}

      {showFund && (
        <div className="hub-modal-overlay" onClick={() => setShowFund(false)} role="presentation">
          <div className="hub-modal" onClick={(e) => e.stopPropagation()} role="dialog">
            <h2 className="text-xl font-bold mb-4">Fund wallet</h2>
            {error && <div className="hub-alert-error">{error}</div>}

            {Number(fundAmount) >= 100 && palmpayEnabled && (
              <div className="text-xs mb-3 space-y-1" style={{ color: "var(--gh-muted)" }}>
                {palmpayPayInMethods.includes("bank_transfer") &&
                  formatDepositFeeHint(
                    depositQuoteFromConfig(paymentConfig, "palmpay", "bank_transfer", fundAmount),
                  ) && (
                    <p>
                      Bank transfer:{" "}
                      {formatDepositFeeHint(
                        depositQuoteFromConfig(paymentConfig, "palmpay", "bank_transfer", fundAmount),
                      )}
                    </p>
                  )}
                {palmpayPayInMethods.includes("pay_wallet") &&
                  formatDepositFeeHint(
                    depositQuoteFromConfig(paymentConfig, "palmpay", "pay_wallet", fundAmount),
                  ) && (
                    <p>
                      PalmPay wallet:{" "}
                      {formatDepositFeeHint(
                        depositQuoteFromConfig(paymentConfig, "palmpay", "pay_wallet", fundAmount),
                      )}
                    </p>
                  )}
              </div>
            )}

            <input
              type="number"
              placeholder="Amount (min ₦100)"
              value={fundAmount}
              onChange={(e) => setFundAmount(e.target.value)}
              min={100}
            />
            <div className="flex flex-col gap-2">
              <button type="button" className="hub-btn-secondary" onClick={() => setShowFund(false)}>
                Cancel
              </button>
              {paymentConfigLoading && !paymentConfig ? (
                <p
                  className="flex items-center justify-center gap-2 text-sm py-2"
                  style={{ color: "var(--gh-muted)" }}
                >
                  <LoaderCircle className="animate-spin" size={18} />
                  Loading payment options…
                </p>
              ) : paymentConfigError && !paymentConfig ? (
                <button
                  type="button"
                  className="hub-btn-primary"
                  onClick={() => void fetchPaymentConfig()}
                >
                  Could not load payment options — tap to retry
                </button>
              ) : (
                <>
                  {fundOptionsReady && paystackEnabled && (
                    <button
                      type="button"
                      className="hub-btn-primary flex items-center justify-center gap-2"
                      onClick={() => submitFund("paystack")}
                      disabled={fundingGateway != null}
                    >
                      {fundingGateway === "paystack" && (
                        <LoaderCircle className="animate-spin" size={18} />
                      )}
                      Pay with Paystack
                    </button>
                  )}
                  {fundOptionsReady && palmpayEnabled && palmpayPayInMethods.includes("bank_transfer") && (
                    <button
                      type="button"
                      className="hub-btn-primary flex items-center justify-center gap-2"
                      onClick={() => submitFund("palmpay", "bank_transfer")}
                      disabled={fundingGateway != null}
                    >
                      {fundingGateway === "palmpay:bank_transfer" && (
                        <LoaderCircle className="animate-spin" size={18} />
                      )}
                      Bank transfer (PalmPay)
                    </button>
                  )}
                  {fundOptionsReady && palmpayEnabled && palmpayPayInMethods.includes("pay_wallet") && (
                    <button
                      type="button"
                      className="hub-btn-primary flex items-center justify-center gap-2"
                      onClick={() => submitFund("palmpay", "pay_wallet")}
                      disabled={fundingGateway != null}
                    >
                      {fundingGateway === "palmpay:pay_wallet" && (
                        <LoaderCircle className="animate-spin" size={18} />
                      )}
                      PalmPay wallet
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {palmpayTransfer && (
        <div
          className="hub-modal-overlay"
          onClick={() => {
            if (!verifyingTransfer) {
              minimizePalmpayTransfer();
            }
          }}
          role="presentation"
        >
          <div className="hub-modal" onClick={(e) => e.stopPropagation()} role="dialog">
            <h2 className="text-xl font-bold mb-2">Transfer to fund wallet</h2>
            <p className="text-sm mb-2" style={{ color: "var(--gh-muted)" }}>
              Send exactly{" "}
              <strong>{formatNaira(palmpayTransfer.virtualAccount.amount)}</strong> to this one-time
              account. You can switch to your bank app after copying — no need to tap confirm;
              your wallet updates automatically when PalmPay receives the transfer.
            </p>
            <PalmpayTransferExpiry
              expiresAt={palmpayTransfer.expiresAt}
              onExpired={handlePalmpayTransferExpired}
            />
            {Number(palmpayTransfer.virtualAccount.walletCredit) > 0 && (
              <p className="text-xs mb-2" style={{ color: "var(--gh-muted)" }}>
                Wallet credit after payment:{" "}
                {formatNaira(palmpayTransfer.virtualAccount.walletCredit)}
                {Number(palmpayTransfer.virtualAccount.fee) > 0 &&
                  ` (includes ${formatNaira(palmpayTransfer.virtualAccount.fee)} processing fee in transfer amount)`}
              </p>
            )}

            <dl className="text-sm space-y-2 mb-3">
              <div>
                <dt className="font-semibold">Bank</dt>
                <dd>{palmpayTransfer.virtualAccount.bankName || "—"}</dd>
              </div>
              <div>
                <dt className="font-semibold">Account name</dt>
                <dd>
                  {formatPalmPayAccountNameDisplay(palmpayTransfer.virtualAccount.accountName) ||
                    "—"}
                </dd>
              </div>
            </dl>

            <div
              className="rounded-xl bg-gray-100/90 dark:bg-slate-800/90 px-4 mb-4"
              role="group"
              aria-label="Copy account number and amount"
            >
              <CopyableTransferField
                label="Account number"
                displayValue={palmpayTransfer.virtualAccount.accountNumber || "—"}
                copyValue={String(palmpayTransfer.virtualAccount.accountNumber || "").replace(/\D/g, "")}
                mono
                onCopied={() => showToast("Account number copied.")}
                onCopyFailed={() => showToast("Could not copy. Select and copy manually.", "error")}
              />
              <CopyableTransferField
                label="Amount"
                displayValue={formatNaira(palmpayTransfer.virtualAccount.amount)}
                copyValue={formatAmountForBankCopy(palmpayTransfer.virtualAccount.amount)}
                mono
                onCopied={() => showToast("Amount copied.")}
                onCopyFailed={() => showToast("Could not copy. Select and copy manually.", "error")}
              />
            </div>
            {palmpayTransfer.checkoutUrl && (
              <button
                type="button"
                className="hub-btn-secondary w-full mb-2"
                onClick={() => redirectToPalmPayCheckout(palmpayTransfer.checkoutUrl)}
              >
                Open PalmPay payment page
              </button>
            )}
            <button
              type="button"
              className="hub-btn-primary w-full flex items-center justify-center gap-2"
              onClick={confirmPalmpayBankTransfer}
              disabled={verifyingTransfer || palmpayTransferExpired}
            >
              {verifyingTransfer && <LoaderCircle className="animate-spin" size={18} />}
              Check payment now
            </button>
            <button
              type="button"
              className="hub-btn-secondary w-full mt-2"
              onClick={minimizePalmpayTransfer}
              disabled={verifyingTransfer}
            >
              Done — I&apos;ll pay in my bank app
            </button>
            <button
              type="button"
              className="text-xs w-full mt-3 underline opacity-70"
              style={{ color: "var(--gh-muted)" }}
              onClick={() => void cancelPalmpayDeposit()}
              disabled={verifyingTransfer}
            >
              Cancel this deposit
            </button>
          </div>
        </div>
      )}

      {showWithdraw && (
        <div
          className="hub-modal-overlay"
          onClick={() => setShowWithdraw(false)}
          role="presentation"
        >
          <div className="hub-modal" onClick={(e) => e.stopPropagation()} role="dialog">
            <h2 className="text-xl font-bold mb-4">Withdraw funds</h2>
            <p className="text-sm mb-3" style={{ color: "var(--gh-muted)" }}>
              Payouts go to your verified bank account
              {paymentConfig?.withdrawals?.gateway === "palmpay" ? " via PalmPay." : " via Paystack."}
            </p>
            {error && <div className="hub-alert-error">{error}</div>}
            {bankAccounts.length === 0 && (
              <div className="hub-alert-error mb-3">
                No bank account found.{" "}
                <Link to="/bank-accounts" className="underline font-semibold">
                  Add one
                </Link>{" "}
                — your profile full name must match your bank account name.
              </div>
            )}
            <select value={selectedBank} onChange={(e) => setSelectedBank(e.target.value)}>
              <option value="">Select bank account</option>
              {bankAccounts.map((bank) => (
                <option key={bank.id} value={bank.id}>
                  {bank.bank_name} - {bank.account_number}
                </option>
              ))}
            </select>
            <input
              type="number"
              placeholder="Amount to receive in bank (min ₦100)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            {withdrawQuote && (
              <p className="text-xs mb-3" style={{ color: "var(--gh-muted)" }}>
                {formatWithdrawFeeLine(withdrawQuote)}
              </p>
            )}
            <div className="flex flex-col gap-2">
              <button type="button" className="hub-btn-secondary" onClick={() => setShowWithdraw(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="hub-btn-primary flex items-center justify-center gap-2"
                onClick={submitWithdrawal}
                disabled={loading}
              >
                {loading && <LoaderCircle className="animate-spin" size={18} />}
                Submit withdrawal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
