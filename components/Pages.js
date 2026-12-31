'use client'
import { useState, useEffect, useRef, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { QRCodeSVG } from 'qrcode.react'
import { 
  db, useDB, toast, f, createRequest, refreshUser, changePassword,
  supabase, REFERRAL_REWARD_PERCENT, DEPOSIT_APPROVAL_BONUS_PERCENT,
  DEPOSIT_WAGER_MULTIPLIER, MIN_WITHDRAWAL_AMOUNT
} from '../lib/supabase-db'
import { GAMES } from './meta'
import { SpinMasterLogo, GameWordmark } from './SpinMasterLogo'

function playerRequestStatus(status) {
  const normalized = String(status || 'pending').toLowerCase()
  return {
    label: normalized === 'approved' ? 'Completed' : normalized.charAt(0).toUpperCase() + normalized.slice(1),
    className: normalized === 'approved' ? 'completed' : normalized
  }
}

const DEPOSIT_METHODS = [
  { id: 'upi', label: 'UPI QR', image: null, channel: 'UPI QR' },
  { id: 'phonepe', label: 'PhonePe × QR', image: '/payment-logos/phonepe.svg', channel: 'PhonePe QR' },
  { id: 'gpay', label: 'GPay × QR', image: '/payment-logos/gpay-logo.png', channel: 'GPay QR' },
  { id: 'paytm', label: 'Paytm × QR', image: '/payment-logos/paytm.svg', channel: 'Paytm QR' },
  { id: 'usdt-trc20', label: 'USDT TRC20', image: '/payment-logos/tether.svg', network: 'TRC20' },
  { id: 'usdt-bep20', label: 'USDT BEP20', image: '/payment-logos/tether.svg', network: 'BEP20' }
]

function CryptoNetworkBadge({ network }) {
  return (
    <span className={`wallet-network-logo wallet-network-logo--${network.toLowerCase()}`} aria-hidden="true">
      {network === 'TRC20' ? (
        <svg viewBox="0 0 24 24"><path d="M5 5h14v3h-5v12h-4V8H5z" /></svg>
      ) : (
        <svg viewBox="0 0 24 24">
          <path d="m12 2 4.2 4.2L12 10.4 7.8 6.2 12 2Zm-5.8 5.8L10.4 12l-4.2 4.2L2 12l4.2-4.2Zm11.6 0L22 12l-4.2 4.2L13.6 12l4.2-4.2ZM12 13.6l4.2 4.2L12 22l-4.2-4.2 4.2-4.2Z" />
        </svg>
      )}
    </span>
  )
}

function MiniUpiLogo() {
  return (
    <svg viewBox="0 0 88 28" aria-hidden="true">
      <text x="2" y="22" fontFamily="Arial,sans-serif" fontSize="23" fontWeight="900" fontStyle="italic" fill="#243b75" letterSpacing="1">UPI</text>
      <polygon points="56,3 70,14 56,25 62,14" fill="#f58220" />
      <polygon points="68,3 82,14 68,25 74,14" fill="#138808" />
    </svg>
  )
}

export function HubIcon({ name }) {
  const icons = {
    home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></>,
    activity: <><path d="M4 19V9m5 10V5m5 14v-7m5 7V3" /><path d="M2 21h20" /></>,
    promotion: <><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></>,
    account: <><circle cx="12" cy="8" r="3.5" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    wallet: <><rect x="3" y="6" width="18" height="15" rx="2" /><path d="M3 9h18M16 14h2" /><path d="M6 6V4a1 1 0 0 1 1-1h12" /></>,
    deposit: <><path d="M12 16V4m-5 5 5-5 5 5" /><path d="M4 14v6a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6" /></>,
    withdraw: <><path d="M12 4v12m5-5-5 5-5-5" /><path d="M4 14v6a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6" /></>,
    vip: <><path d="m12 3 2.2 5 5.4.5-4.1 3.6 1.2 5.2-4.7-2.8-4.7 2.8 1.2-5.2-4.1-3.6 5.4-.5z" /><path d="M5 20h14" /></>,
    history: <><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" /><path d="M3 3v5h5m4-1v5l3 2" /></>,
    transactions: <><path d="M4 7h15l-3-3m4 13H5l3 3" /><path d="M19 7v4M5 17v-4" /></>,
    notifications: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    gift: <><rect x="3" y="9" width="18" height="12" rx="1" /><path d="M2 6h20v4H2zm10 0v15M12 6H8.5a2 2 0 1 1 2-2c0 1.1 1.5 2 1.5 2zm0 0h3.5a2 2 0 1 0-2-2c0 1.1-1.5 2-1.5 2z" /></>,
    coupon: <><path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z" /><path d="M13 8v2m0 4v2" /></>,
    chart: <><path d="M4 20V10m5 10V4m5 16v-7m5 7V7" /><path d="M2 21h20" /></>,
    language: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09A1.65 1.65 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.09a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>,
    feedback: <><path d="M4 5h16v12H9l-5 4z" /><path d="M8 9h8m-8 4h5" /></>,
    announcement: <><path d="M4 14V9l15-5v15L4 14z" /><path d="m7 15 2 6h4l-2-5M19 9h2v5h-2" /></>,
    support: <><path d="M4 13v-2a8 8 0 0 1 16 0v2" /><path d="M4 13h3v6H5a2 2 0 0 1-2-2v-2a2 2 0 0 1 1-2zm16 0h-3v6h2a2 2 0 0 0 2-2v-2a2 2 0 0 0-1-2zM17 20a5 5 0 0 1-5 2h-1" /></>,
    guide: <><path d="M4 5a2 2 0 0 1 2-2h13v17H6a2 2 0 0 1-2-2z" /><path d="M4 17a2 2 0 0 1 2-2h13M8 7h7m-7 4h7" /></>,
    about: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10h.01" /></>,
    wager: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    bonus: <><path d="m12 3 2.3 5.1 5.6.6-4.2 3.8 1.2 5.5-4.9-2.9-4.9 2.9 1.2-5.5-4.2-3.8 5.6-.6z" /><path d="m9 20 3 2 3-2" /></>,
    vault: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 5V3h10v2m-5 5v6m-3-3h6" /></>,
    profile: <><circle cx="12" cy="8" r="3.5" /><path d="M5 21a7 7 0 0 1 14 0" /></>
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{icons[name] || icons.about}</svg>
}

export function Wallet({ u, me, initialTab = 'd', onSupport }) {
  const [tab, setTab] = useState(initialTab)
  const [dq, setDq] = useState(500)
  const [utr, setUtr] = useState('')
  const [wu, setWu] = useState('')
  const [wa, setWa] = useState('')
  const [wMethod, setWMethod] = useState('upi')
  const [bankAcc, setBankAcc] = useState('')
  const [bankIfsc, setBankIfsc] = useState('')
  const [bankName, setBankName] = useState('')
  const [bankHolder, setBankHolder] = useState('')
  const [requests, setRequests] = useState([])
  const [bets, setBets] = useState([])
  const [reqPage, setReqPage] = useState(0)
  const [expandedRequestId, setExpandedRequestId] = useState(null)
  const [betPage, setBetPage] = useState(0)
  const [upiPoolRaw, setUpiPoolRaw] = useState(() => db().cfg?.upi || '8812862976@ybl')
  const [upiChannels, setUpiChannels] = useState(() => db().cfg?.upiChannels || {})
  const [selectedDepositMethod, setSelectedDepositMethod] = useState('upi')
  const [activeUpiId, setActiveUpiId] = useState('8812862976@ybl')
  const [depositStep, setDepositStep] = useState('form') // 'form' | 'pay'
  const [secondsLeft, setSecondsLeft] = useState(300)
  const [showBackWarn, setShowBackWarn] = useState(false)
  const [faqOpen, setFaqOpen] = useState(false)
  const [submittingDeposit, setSubmittingDeposit] = useState(false)
  const [submittingWithdraw, setSubmittingWithdraw] = useState(false)
  const D = useDB()
  const lockWithdrawUpi = D?.cfg?.lockWithdrawUpi !== false
  const wagerRemaining = Math.max(0, Number(db().users?.[me]?.bonus_needed ?? u.bonus_needed ?? 0))
  const depositWagerTarget = useMemo(() => requests
    .filter(request => String(request.type || '').toLowerCase() === 'deposit' && String(request.status || '').toLowerCase() === 'approved')
    .reduce((total, request) => total + Number(request.amount || 0) * DEPOSIT_WAGER_MULTIPLIER, 0), [requests])
  const wagerTarget = Math.max(depositWagerTarget, wagerRemaining)
  const wagerCompleted = Math.max(0, wagerTarget - wagerRemaining)

  useEffect(() => {
    if (depositStep !== 'pay') return
    setSecondsLeft(300)
    const iv = setInterval(() => {
      setSecondsLeft(prev => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(iv)
  }, [depositStep])

  useEffect(() => {
    if (depositStep !== 'pay' || typeof document === 'undefined') return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prevOverflow }
  }, [depositStep])

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  const UpiBrandLogo = ({ size = 'md' }) => {
    const w = size === 'lg' ? 76 : size === 'sm' ? 54 : 66
    const h = size === 'lg' ? 24 : size === 'sm' ? 18 : 22
    return (
      <svg viewBox="0 0 88 28" width={w} height={h} aria-label="UPI" style={{ display: 'block', flexShrink: 0 }}>
        <text x="2" y="22" fontFamily="'Arial Black',system-ui,sans-serif" fontSize="23" fontWeight="900" fontStyle="italic" fill="#ffffff" letterSpacing="1">UPI</text>
        <polygon points="56,3 70,14 56,25 62,14" fill="#ff7a00" />
        <polygon points="68,3 82,14 68,25 74,14" fill="#138808" />
      </svg>
    )
  }

  const parseUpiPool = (raw) => String(raw || '')
    .split(/[\n,]+/)
    .map(v => v.trim())
    .filter(Boolean)

  const pickRandomUpi = (raw) => {
    const list = parseUpiPool(raw)
    if (!list.length) return '8812862976@ybl'
    return list[Math.floor(Math.random() * list.length)]
  }

  useEffect(() => {
    refreshUser()
    fetchData()
  }, [me, u?.id])

  useEffect(() => {
    setTab(initialTab)
    setReqPage(0)
    setDepositStep('form')
  }, [initialTab])

  const fetchData = async () => {
    try {
      const cfg = await import('../lib/supabase-db').then(m => m.fetchConfig())
      if (cfg?.upi) {
        setUpiPoolRaw(cfg.upi)
        setActiveUpiId(prev => parseUpiPool(cfg.upi).includes(prev) ? prev : pickRandomUpi(cfg.upi))
      }
      if (cfg?.upiChannels) setUpiChannels(cfg.upiChannels)
    } catch (e) {
      const { data: cfgData } = await supabase.from('game_config').select('upi_id').eq('id', 1).maybeSingle()
      if (cfgData?.upi_id) {
        setUpiPoolRaw(cfgData.upi_id)
        setActiveUpiId(pickRandomUpi(cfgData.upi_id))
      }
    }

    if (u?.id) {
      const { data: reqs } = await supabase
        .from('requests')
        .select('*')
        .eq('user_id', u.id)
        .order('created_at', { ascending: false })
      setRequests(reqs || [])

      const { data: bData } = await supabase
        .from('bets')
        .select('*')
        .eq('user_id', u.id)
        .order('created_at', { ascending: false })
        .limit(100)
      if (bData && bData.length) {
        setBets(bData)
      } else {
        const local = (u.bets || []).map((b, i) => ({
          id: 'local-' + i,
          game: b.g,
          amount: b.a,
          win_amount: b.w,
          created_at: new Date(b.t).toISOString()
        }))
        setBets(local)
      }
    }
  }

  const link = `upi://pay?pa=${encodeURIComponent(activeUpiId)}&pn=SpinMaster123&am=${dq}&cu=INR`
  const activeMethod = DEPOSIT_METHODS.find(method => method.id === selectedDepositMethod) || DEPOSIT_METHODS[0]
  const withdrawalAmount = Math.max(0, Number(wa) || 0)

  function getDepositAddress(methodId) {
    if (methodId === 'upi') return pickRandomUpi(upiPoolRaw)
    return String(upiChannels[methodId] || '').trim() || pickRandomUpi(upiPoolRaw)
  }

  function continueToPay() {
    if (!(Number(dq) >= 1)) return toast('Enter deposit amount')
    setActiveUpiId(getDepositAddress(selectedDepositMethod))
    setDepositStep('pay')
  }

  async function dsub() {
    if (submittingDeposit) return
    if (!/^\d{12}$/.test(utr.trim())) return toast('UTR must be 12 digits')
    if (!(dq >= 1)) return toast('Enter amount')
    setSubmittingDeposit(true)
    try {
      const res = await createRequest('deposit', +dq, `${activeMethod.channel}: ${utr.trim()}`)
      if (res.error) return toast(res.error)
      setUtr('')
      setDepositStep('form')
      toast('Submitted. Awaiting approval')
      fetchData()
    } finally {
      setSubmittingDeposit(false)
    }
  }

  const lockedWithdrawRef = useMemo(() => {
    const valid = requests
      .filter(r => String(r.type || '').toLowerCase() === 'withdraw' && String(r.status || '').toLowerCase() !== 'rejected')
      .map(r => String(r.upi_id || r.utr || '').trim())
      .filter(Boolean)
    return valid.length ? valid[valid.length - 1] : null
  }, [requests])

  const isWithdrawLockedToAccount = Boolean(lockWithdrawUpi && lockedWithdrawRef)

  useEffect(() => {
    if (!isWithdrawLockedToAccount || !lockedWithdrawRef) return
    if (lockedWithdrawRef.startsWith('Bank:')) {
      setWMethod('bank')
    } else {
      setWMethod('upi')
      setWu(lockedWithdrawRef)
    }
  }, [isWithdrawLockedToAccount, lockedWithdrawRef])

  async function wsub() {
    if (submittingWithdraw) return
    const a = Number((Math.round((Number(wa) || 0) * 100) / 100).toFixed(2))
    if (wagerRemaining > 0) {
      return toast('Wager ₹' + f(wagerRemaining) + ' more before withdrawing')
    }
    if (a < MIN_WITHDRAWAL_AMOUNT) return toast('Minimum withdrawal is ₹' + f(MIN_WITHDRAWAL_AMOUNT))
    if (a > u.balance) return toast('Check withdrawal amount')

    let withdrawRef = ''
    if (isWithdrawLockedToAccount && lockedWithdrawRef) {
      withdrawRef = lockedWithdrawRef
    } else if (wMethod === 'upi') {
      if (!wu.trim() || !wu.includes('@')) return toast('Enter valid UPI ID (e.g. name@bank)')
      withdrawRef = wu.trim()
    } else {
      if (!bankHolder.trim()) return toast('Enter account holder name')
      if (!bankAcc.trim() || bankAcc.trim().length < 8) return toast('Enter valid bank account number')
      if (!bankIfsc.trim() || bankIfsc.trim().length < 9) return toast('Enter valid IFSC code (e.g. SBIN0001234)')
      withdrawRef = `Bank: ${bankName.trim() || 'Bank'} | A/C: ${bankAcc.trim()} | IFSC: ${bankIfsc.trim().toUpperCase()} | Name: ${bankHolder.trim()}`
    }

    setSubmittingWithdraw(true)
    try {
      const res = await createRequest('withdraw', a, withdrawRef)
      if (res.error) return toast(res.error)
      setWa('')
      if (!isWithdrawLockedToAccount) {
        setWu('')
        setBankAcc('')
        setBankIfsc('')
        setBankHolder('')
      }
      toast(`Withdrawal requested: ₹${f(a)}`)
      await refreshUser()
      fetchData()
    } finally {
      setSubmittingWithdraw(false)
    }
  }

  const PAGE_SIZE = 10
  const requestType = tab === 'd' ? 'deposit' : 'withdraw'
  const filteredRequests = useMemo(() => {
    const raw = requests.filter(request => String(request.type || '').toLowerCase() === requestType)
    const statusRank = (s) => {
      const v = String(s || '').toLowerCase()
      return v === 'approved' ? 3 : v === 'rejected' ? 2 : 1
    }
    const result = []
    const seenDepositKeys = new Map()
    for (const req of raw) {
      const ref = String(req.upi_id || req.utr || '').trim().toLowerCase()
      if (requestType === 'deposit' && ref) {
        const utrMatch = ref.match(/\d{12}/)
        const key = utrMatch ? utrMatch[0] : `${Number(req.amount || 0)}:${ref}`
        if (seenDepositKeys.has(key)) {
          const idx = seenDepositKeys.get(key)
          if (statusRank(req.status) > statusRank(result[idx].status)) {
            result[idx] = req
          }
          continue
        }
        seenDepositKeys.set(key, result.length)
      } else if (requestType === 'withdraw' && ref) {
        const ts = req.created_at ? new Date(req.created_at).getTime() : 0
        const dupIdx = result.findIndex(prev => {
          const prevRef = String(prev.upi_id || prev.utr || '').trim().toLowerCase()
          const prevTs = prev.created_at ? new Date(prev.created_at).getTime() : 0
          return prevRef === ref && Number(prev.amount || 0) === Number(req.amount || 0) && Math.abs(prevTs - ts) < 15000
        })
        if (dupIdx >= 0) {
          if (statusRank(req.status) > statusRank(result[dupIdx].status)) {
            result[dupIdx] = req
          }
          continue
        }
      }
      result.push(req)
    }
    return result
  }, [requests, requestType])
  const reqTotalPages = Math.max(1, Math.ceil(filteredRequests.length / PAGE_SIZE))
  const displayedReqs = filteredRequests.slice(reqPage * PAGE_SIZE, (reqPage + 1) * PAGE_SIZE)

  const betTotalPages = Math.max(1, Math.ceil(bets.length / PAGE_SIZE))
  const displayedBets = bets.slice(betPage * PAGE_SIZE, (betPage + 1) * PAGE_SIZE)

  return (
    <div className="wallet-page">
      <div className="page-title"><div><h2>Wallet</h2><p>Manage your balance securely.</p></div></div>
      <div className="wallet-balance-card">
        <small>Available balance</small>
        <strong>{u.hide_balance ? '••••••' : `₹${f(u.balance)}`}</strong>
        <div className="wallet-tabs">
          <button className={tab === 'd' ? 'selected' : ''} onClick={() => { setTab('d'); setReqPage(0); setExpandedRequestId(null) }}>＋ Deposit</button>
          <button className={tab === 'w' ? 'selected' : ''} onClick={() => { setTab('w'); setReqPage(0); setExpandedRequestId(null) }}>↗ Withdraw</button>
        </div>
      </div>

      {tab === 'd' ? (
        depositStep === 'form' ? (
          <div className="wallet-section">
            <h2>Add money</h2>
            <p>Choose an available payment method and enter your deposit amount.</p>
            <div className="wallet-channel-grid wallet-deposit-methods">
              {DEPOSIT_METHODS.map(method => {
                const crypto = method.id.startsWith('usdt-')
                const logoClass = method.id === 'upi'
                  ? ' wallet-upi-bare'
                  : crypto ? ' wallet-payment-logo--crypto' : ` wallet-payment-logo--${method.id}`
                return (
                  <button
                    type="button"
                    key={method.id}
                    className={`wallet-channel wallet-deposit-method${!crypto && selectedDepositMethod === method.id ? ' selected' : ''}${crypto ? ' wallet-deposit-crypto' : ''}`}
                    onClick={() => {
                      if (crypto) return toast('Coming soon')
                      setSelectedDepositMethod(method.id)
                    }}
                    aria-label={crypto ? `${method.label}, coming soon` : method.label}
                  >
                    <span className={`wallet-payment-logo${logoClass}`}>
                      {method.id === 'paytm' ? (
                        <span className="wallet-paytm-wordmark" aria-label="Paytm"><span>pay</span><span>tm</span></span>
                      ) : method.image ? <img src={method.image} alt="" /> : <UpiBrandLogo size="md" />}
                      {crypto && <CryptoNetworkBadge network={method.network} />}
                    </span>
                    <span className="wallet-method-copy">
                      <b>{method.label}</b>
                    </span>
                  </button>
                )
              })}
            </div>

            <label className="wallet-field-label">Deposit amount</label>
            <div className="wallet-amount-grid">
              {[100, 500, 1000, 3000].map(amount => (
                <button type="button" key={amount} className={Number(dq) === amount ? 'selected' : ''} onClick={() => setDq(amount)}>₹{amount >= 1000 ? `${amount / 1000}k` : amount}</button>
              ))}
            </div>
            <input type="number" min="1" value={dq} onChange={(e) => setDq(e.target.value)} aria-label="Deposit amount" />
            <button type="button" className="wallet-submit" onClick={continueToPay}>Continue to Pay ₹{f(Number(dq) || 0)} →</button>
            <div className="wallet-instructions">
              <b>Deposit instructions</b>
              Tap Continue to open the payment QR page, complete the UPI transfer, and enter your 12-digit UTR. A {DEPOSIT_WAGER_MULTIPLIER}× deposit wager is required before withdrawal.
            </div>
          </div>
        ) : (
          typeof document !== 'undefined' ? createPortal(
          <div className="wallet-pay-fullscreen" role="dialog" aria-modal="true" aria-label={`Complete ${activeMethod.label} payment`}>
            <header className="wallet-pay-topbar">
              <button type="button" className="wallet-pay-back" onClick={() => setShowBackWarn(true)}>← Back</button>
              <b>Complete Payment</b>
              <button type="button" className="wallet-pay-help" onClick={() => { setDepositStep('form'); onSupport?.() }}>Support</button>
            </header>

            <div className="wallet-pay-scroll" style={{ overflowY: showBackWarn ? 'hidden' : 'auto' }}>
              <div className="wallet-pay-amount-card">
                <small>Amount to pay</small>
                <strong>₹{f(Number(dq) || 0)}</strong>
              </div>

              <div className={`wallet-pay-timer${secondsLeft <= 60 ? ' is-urgent' : ''}`}>
                <span>Time remaining</span>
                <b>{formatTimer(secondsLeft)}</b>
              </div>

              <div className="wallet-pay-qr-only">
                <div className="wallet-pay-upi-head">
                  {activeMethod.image ? (
                    <span className={`wallet-payment-logo wallet-payment-logo--${activeMethod.id}`}>
                      {activeMethod.id === 'paytm' ? (
                        <span className="wallet-paytm-wordmark" aria-label="Paytm"><span>pay</span><span>tm</span></span>
                      ) : <img src={activeMethod.image} alt="" />}
                    </span>
                  ) : <UpiBrandLogo size="md" />}
                  <span>Scan with {activeMethod.label.replace(' × QR', '')} or any UPI app</span>
                </div>
                <div className="wallet-qr-white-frame"><QRCodeSVG value={link} size={204} /></div>
                {secondsLeft === 0 && (
                  <button type="button" className="wallet-timer-refresh" onClick={() => {
                    setActiveUpiId(getDepositAddress(selectedDepositMethod))
                    setSecondsLeft(300)
                  }}>
                    QR Expired — Refresh QR
                  </button>
                )}
              </div>

              <div className="wallet-pay-utr-box">
                <label className="wallet-field-label">12-digit UTR / Reference Number</label>
                <input
                  inputMode="numeric"
                  maxLength={12}
                  value={utr}
                  onChange={(e) => setUtr(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="Enter 12-digit UTR after paying"
                />
                <button type="button" className="wallet-submit" onClick={dsub} disabled={secondsLeft === 0 || submittingDeposit}>
                  {submittingDeposit ? 'Submitting...' : 'Submit deposit request'}
                </button>
              </div>

              <div className="wallet-instructions wallet-pay-instructions">
                <b className="wallet-gold-heading">Payment Instructions</b>
                <ul className="wallet-pay-list">
                  <li>Scan QR with PhonePe, GPay, Paytm, or any UPI app.</li>
                  <li>Pay the exact amount: <strong className="wallet-gold-inline">₹{f(Number(dq) || 0)}</strong>.</li>
                  <li>Enter the <strong className="wallet-gold-inline">12-digit UTR</strong> from your receipt above.</li>
                  <li>Deposits are verified and credited shortly.</li>
                </ul>
              </div>

              <div className="wallet-pay-actions-row">
                <button type="button" className="wallet-support-cta" onClick={() => { setDepositStep('form'); onSupport?.() }}>
                  <HubIcon name="support" /> <span>Customer Support</span>
                </button>
                <button type="button" className="wallet-faq-toggle" onClick={() => setFaqOpen(v => !v)}>
                  {faqOpen ? 'Hide FAQ ▲' : 'Emergency & FAQ ▼'}
                </button>
              </div>

              {faqOpen && (
                <div className="wallet-faq-box">
                  <b>Money deducted but not updated?</b>
                  <p>Wait 2–5 minutes after submitting your 12-digit UTR. If still pending, tap Customer Support with your UTR screenshot.</p>
                  <b>Paid a different amount?</b>
                  <p>Do not retry immediately. Submit the UTR and contact Customer Support to match your payment manually.</p>
                  <b>Closed the page without UTR?</b>
                  <p>Find the transaction in your UPI app history, copy the 12-digit UTR, and contact Support.</p>
                </div>
              )}
            </div>

            {showBackWarn && (
              <div className="wallet-warn-fixed-overlay" onClick={() => setShowBackWarn(false)}>
                <div className="slot-modal wallet-warn-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Confirm leaving payment">
                  <div className="slot-modal-head">
                    <h3>Wait — Did you pay?</h3>
                    <button type="button" onClick={() => setShowBackWarn(false)} aria-label="Close">×</button>
                  </div>
                  <div className="slot-modal-body">
                    <p style={{ marginTop: 0, color: '#f3f4f6' }}>
                      You have not submitted your <b className="wallet-gold-inline">12-digit UTR</b> yet. If you already completed the UPI payment, please stay and enter the UTR so your deposit is not delayed.
                    </p>
                    <div className="wallet-warn-actions">
                      <button type="button" className="p" onClick={() => setShowBackWarn(false)}>Stay &amp; Enter UTR</button>
                      <button type="button" className="wallet-warn-leave" onClick={() => { setShowBackWarn(false); setDepositStep('form') }}>Leave Anyway</button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>,
          document.body
          ) : null
        )
      ) : (
        <div className="wallet-section">
          <h2>Withdraw funds</h2>
          <p>Choose where you want to receive your withdrawal.</p>
          <div className={`wallet-wager-status${wagerRemaining > 0 ? ' is-locked' : ' is-unlocked'}`} role="status">
            <div className="wallet-wager-status-heading">
              <b>{wagerRemaining > 0 ? 'Withdrawal wager remaining' : 'Withdrawal wager complete'}</b>
              <strong>{wagerRemaining > 0 ? 'LOCKED' : 'UNLOCKED'}</strong>
            </div>
            <p>Requirement: {DEPOSIT_WAGER_MULTIPLIER}× approved deposits · ₹{f(wagerTarget)} total</p>
            <div className="wallet-wager-progress" aria-label={`${f(wagerCompleted)} of ${f(wagerTarget)} wagered`}>
              <span style={{ width: `${wagerTarget > 0 ? Math.min(100, (wagerCompleted / wagerTarget) * 100) : 100}%` }} />
            </div>
            <small>Wagered ₹{f(wagerCompleted)} · Remaining ₹{f(wagerRemaining)}</small>
          </div>
          {isWithdrawLockedToAccount && (
            <div className="wallet-lock" style={{ marginBottom: 10 }}>
              🔒 Locked withdrawal account: <b>{lockedWithdrawRef}</b>
            </div>
          )}
          <div className="wallet-channel-grid">
            <button type="button" className={`wallet-channel wallet-withdraw-method ${wMethod === 'upi' ? 'selected' : ''}`} disabled={isWithdrawLockedToAccount && wMethod !== 'upi'} onClick={() => setWMethod('upi')}>
              <span className="wallet-transfer-logo-stack" aria-hidden="true">
                <span className="wallet-transfer-logo wallet-transfer-logo--upi"><MiniUpiLogo /></span>
                <span className="wallet-transfer-logo wallet-transfer-logo--phonepe"><img src="/payment-logos/phonepe.svg" alt="" /></span>
                <span className="wallet-transfer-logo wallet-transfer-logo--gpay"><img src="/payment-logos/gpay-logo.png" alt="" /></span>
                <span className="wallet-transfer-logo wallet-transfer-logo--paytm"><span className="wallet-paytm-wordmark"><span>pay</span><span>tm</span></span></span>
              </span><span><b>UPI transfer</b><small>Send to a UPI ID</small></span>
            </button>
            <button type="button" className={`wallet-channel wallet-withdraw-method ${wMethod === 'bank' ? 'selected' : ''}`} disabled={isWithdrawLockedToAccount && wMethod !== 'bank'} onClick={() => setWMethod('bank')}>
              <span className="wallet-channel-icon"><HubIcon name="wallet" /></span><span><b>Bank transfer</b><small>Send to a bank account</small></span>
            </button>
          </div>

          {isWithdrawLockedToAccount ? (
            <>
              <label className="wallet-field-label">Registered withdrawal {wMethod === 'upi' ? 'UPI ID' : 'Bank Account'}</label>
              <input value={lockedWithdrawRef} readOnly disabled style={{ opacity: 0.85 }} />
            </>
          ) : wMethod === 'upi' ? (
            <>
              <label className="wallet-field-label">UPI ID</label>
              <input placeholder="name@bank" value={wu} onChange={(e) => setWu(e.target.value)} />
            </>
          ) : (
            <>
              <label className="wallet-field-label">Account holder name</label>
              <input placeholder="Name as in bank account" value={bankHolder} onChange={(e) => setBankHolder(e.target.value)} />
              <label className="wallet-field-label">Bank name <span>(optional)</span></label>
              <input placeholder="Enter bank name" value={bankName} onChange={(e) => setBankName(e.target.value)} />
              <label className="wallet-field-label">Account number</label>
              <input placeholder="Enter bank account number" value={bankAcc} onChange={(e) => setBankAcc(e.target.value)} />
              <label className="wallet-field-label">IFSC code</label>
              <input placeholder="Enter IFSC code" value={bankIfsc} onChange={(e) => setBankIfsc(e.target.value.toUpperCase())} />
            </>
          )}

          <label className="wallet-field-label">Withdrawal amount</label>
          <div className="wallet-amount-grid">
            {[500, 1000, 2000, 5000].map(amount => (
              <button type="button" key={amount} className={Number(wa) === amount ? 'selected' : ''} disabled={amount > Number(u.balance || 0)} onClick={() => setWa(amount)}>₹{amount >= 1000 ? `${amount / 1000}k` : amount}</button>
            ))}
          </div>
          <input type="number" min={MIN_WITHDRAWAL_AMOUNT} value={wa} onChange={(e) => setWa(e.target.value)} placeholder={`Minimum ₹${MIN_WITHDRAWAL_AMOUNT}`} />
          <p style={{ marginTop: 8, fontSize: 12 }}>Minimum withdrawal: ₹{f(MIN_WITHDRAWAL_AMOUNT)}</p>
          <div className="wallet-withdrawal-total">
            <span>You will receive</span><b>₹{f(withdrawalAmount)}</b>
          </div>
          <button
            className="wallet-submit"
            onClick={wsub}
            disabled={wagerRemaining > 0 || submittingWithdraw}
          >
            {submittingWithdraw
              ? 'Submitting...'
              : wagerRemaining > 0
              ? '🔒 Withdrawal locked'
              : withdrawalAmount > 0 ? `Request withdrawal · ₹${f(withdrawalAmount)}` : 'Request withdrawal'}
          </button>
        </div>
      )}

      <div className="wallet-section wallet-history-section">
        <div className="wallet-history-heading">
          <b>{tab === 'd' ? 'Deposit history' : 'Withdrawal history'}</b>
          <button onClick={fetchData}>Refresh</button>
        </div>
        {displayedReqs.map(request => {
          const status = playerRequestStatus(request.status)
          const isWithdrawal = String(request.type || '').toLowerCase() === 'withdraw'
          const amount = Number(request.amount || 0)
          const netAmount = amount
          const requestDate = request.created_at ? new Date(request.created_at) : null
          const hasRequestDate = Boolean(requestDate && Number.isFinite(requestDate.getTime()))
          const dateLabel = hasRequestDate ? requestDate.toLocaleDateString() : '—'
          const isExpanded = expandedRequestId === request.id
          return (
            <div className="wallet-request-row" key={request.id}>
              <div className="wallet-request-summary">
                <div className="wallet-request-main">
                  <strong className="wallet-request-amount">₹{f(amount)}</strong>
                  <div className="wallet-request-preview-meta">
                    <span><small>Date</small><b>{dateLabel}</b></span>
                    <span><small>{isWithdrawal ? 'Payout' : 'Amount'}</small><b>₹{f(amount)}</b></span>
                  </div>
                </div>
                <span className={`wallet-request-status status-${status.className}`}>{status.label}</span>
                <button
                  type="button"
                  className="wallet-request-toggle"
                  aria-label={`${isExpanded ? 'Hide' : 'Show'} request details`}
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedRequestId(isExpanded ? null : request.id)}
                >
                  <svg className={isExpanded ? 'is-expanded' : ''} viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
              </div>
              {isExpanded && (
                <div className="wallet-request-details">
                  <div><span>Time</span><b>{hasRequestDate ? requestDate.toLocaleTimeString() : '—'}</b></div>
                  <div><span>{isWithdrawal ? 'Net payout' : 'Net amount'}</span><b>₹{f(netAmount)}</b></div>
                  <div><span>Payment details</span><b>{request.upi_id || request.utr || 'No reference'}</b></div>
                  <div><span>Status</span><b>{status.label}</b></div>
                </div>
              )}
            </div>
          )
        })}
        {!displayedReqs.length && <div className="activity-empty">No {requestType} requests yet</div>}
        {reqTotalPages > 1 && (
          <div className="activity-pagination">
            <button disabled={reqPage === 0} onClick={() => setReqPage(p => p - 1)}>Previous</button>
            <span>Page {reqPage + 1} of {reqTotalPages}</span>
            <button disabled={reqPage >= reqTotalPages - 1} onClick={() => setReqPage(p => p + 1)}>Next</button>
          </div>
        )}
      </div>

      {/* My Bet History Card with 10-Item Pagination */}
      <div className="card" style={{ marginTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <b>My Bet History</b>
          <button onClick={fetchData} style={{ padding: '3px 8px', fontSize: 11, background: 'var(--c2)' }}>Refresh</button>
        </div>
        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ color: 'var(--mut)', borderBottom: '1px solid var(--ln)', textAlign: 'left' }}>
                <th style={{ padding: '8px 6px' }}>Game</th>
                <th style={{ padding: '8px 6px' }}>Bet</th>
                <th style={{ padding: '8px 6px' }}>Result</th>
                <th style={{ padding: '8px 6px', textAlign: 'right' }}>Payout</th>
              </tr>
            </thead>
            <tbody>
              {displayedBets.map((b, i) => {
                const isWin = (b.win_amount || 0) > (b.amount || 0)
                const net = (b.win_amount || 0) - (b.amount || 0)
                return (
                  <tr key={b.id || i} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '9px 6px', textTransform: 'capitalize', fontWeight: 600 }}>{b.game || 'Game'}</td>
                    <td style={{ padding: '9px 6px' }}>₹{f(b.amount)}</td>
                    <td style={{ padding: '9px 6px', fontWeight: 600, color: isWin ? 'var(--ac)' : 'var(--bad)' }}>
                      {isWin ? 'Win' : 'Loss'}
                    </td>
                    <td style={{ padding: '9px 6px', textAlign: 'right', fontWeight: 700, color: isWin ? 'var(--ac)' : 'var(--bad)' }}>
                      {isWin ? '+' : ''}₹{f(net)}
                    </td>
                  </tr>
                )
              })}
              {!displayedBets.length && (
                <tr>
                  <td colSpan="4" style={{ textAlign: 'center', padding: '16px 0', color: 'var(--mut)' }}>No bets yet</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {betTotalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--ln)' }}>
            <button 
              disabled={betPage === 0} 
              onClick={() => setBetPage(p => p - 1)}
              style={{ padding: '4px 10px', fontSize: 12, borderRadius: 6 }}
            >
              ← Previous
            </button>
            <span style={{ fontSize: 12, color: 'var(--mut)' }}>
              Page {betPage + 1} of {betTotalPages}
            </span>
            <button 
              disabled={betPage >= betTotalPages - 1} 
              onClick={() => setBetPage(p => p + 1)}
              style={{ padding: '4px 10px', fontSize: 12, borderRadius: 6 }}
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function getIndiaPeriodRange(period) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]))
  const today = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day))
  const day = 24 * 60 * 60 * 1000
  let start = today
  let end = today + day

  if (period === 'yesterday') {
    start = today - day
    end = today
  } else if (period === 'week') {
    const weekday = new Date(today).getUTCDay()
    start = today - ((weekday + 6) % 7) * day
  } else if (period === 'month') {
    start = Date.UTC(Number(values.year), Number(values.month) - 1, 1)
    end = Date.UTC(Number(values.year), Number(values.month), 1)
  }

  const indiaMidnight = timestamp => new Date(timestamp - (5 * 60 + 30) * 60 * 1000).toISOString()
  return { start: indiaMidnight(start), end: indiaMidnight(end) }
}

function RewardsLanding({ u, onNavigate, title }) {
  const [todayBonus, setTodayBonus] = useState(0)
  const [bonusError, setBonusError] = useState('')

  useEffect(() => {
    if (!u?.id) return
    let active = true
    async function loadTodayBonus() {
      const { start, end } = getIndiaPeriodRange('today')
      const [depositResult, referralResult] = await Promise.all([
        supabase.from('requests').select('amount')
          .eq('user_id', u.id).eq('type', 'deposit').eq('status', 'approved')
          .gte('updated_at', start).lt('updated_at', end),
        supabase.from('transactions').select('amount')
          .eq('user_id', u.id).eq('type', 'Referral reward')
          .gte('created_at', start).lt('created_at', end)
      ])
      if (!active) return
      if (depositResult.error || referralResult.error) {
        console.error('Today bonus load error:', depositResult.error || referralResult.error)
        setBonusError('Could not load today’s bonus.')
        return
      }
      const depositBonuses = (depositResult.data || []).reduce(
        (total, row) => total + Number((Number(row.amount || 0) * DEPOSIT_APPROVAL_BONUS_PERCENT / 100).toFixed(2)),
        0
      )
      const referralBonuses = (referralResult.data || []).reduce((total, row) => total + Math.max(0, Number(row.amount || 0)), 0)
      setTodayBonus(depositBonuses + referralBonuses)
      setBonusError('')
    }
    loadTodayBonus()
    return () => { active = false }
  }, [u?.id])

  const comingSoon = () => toast('Coming soon')
  const shortcuts = [
    { icon: 'invite', label: 'Invite bonus', action: () => onNavigate('referral') },
    { icon: 'rebate', label: 'Betting rebate', action: comingSoon },
    { icon: 'jackpot', label: 'Super jackpot', action: comingSoon },
    { icon: 'firstgift', label: 'First gift', action: comingSoon },
    { icon: 'wheel', label: 'Invite wheel', action: comingSoon }
  ]

  const renderRewardShortcutIcon = (kind) => {
    switch (kind) {
      case 'invite':
        return (
          <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="10" r="4" />
            <path d="M4 22a7 7 0 0 1 14 0" />
            <path d="M21 9v6M18 12h6" />
          </svg>
        )
      case 'rebate':
        return (
          <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="14" cy="14" r="10" />
            <path d="M10.5 17.5l7-7" />
            <circle cx="10.5" cy="10.5" r="1.4" fill="currentColor" stroke="none" />
            <circle cx="17.5" cy="17.5" r="1.4" fill="currentColor" stroke="none" />
          </svg>
        )
      case 'jackpot':
        return (
          <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 20l2-11 5.5 4.5L14 6l2.5 7.5L22 9l2 11H4z" />
            <path d="M6 23h16" />
          </svg>
        )
      case 'firstgift':
        return (
          <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="11" width="20" height="4" rx="1" />
            <path d="M6 15v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8" />
            <path d="M14 11v13" />
            <path d="M14 11H9.5a2.5 2.5 0 1 1 2-4c1.2 1.2 2.5 4 2.5 4zm0 0h4.5a2.5 2.5 0 1 0-2-4c-1.2 1.2-2.5 4-2.5 4z" />
          </svg>
        )
      default:
        return (
          <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="14" cy="14" r="10" />
            <circle cx="14" cy="14" r="2.6" fill="currentColor" stroke="none" />
            <path d="M14 4v7.4M14 16.6V24M4 14h7.4M16.6 14H24M6.9 6.9l5.2 5.2M15.9 15.9l5.2 5.2M21.1 6.9l-5.2 5.2M12.1 15.9l-5.2 5.2" />
          </svg>
        )
    }
  }

  return (
    <div className="rewards-page">
      <div className="page-title"><div><h2>{title}</h2><p>Rewards, offers and activity</p></div></div>
      <section className="rewards-hero">
        <div className="rewards-brand"><SpinMasterLogo size="sm" /> <span className="rewards-brand-sub">REWARDS</span></div>
        <div className="rewards-totals">
          <div><small>Today's bonus</small><strong>₹{f(todayBonus)}</strong></div>
          <div><small>Total bonus</small><strong>₹{f(u.bonus_balance || 0)}</strong></div>
        </div>
        {bonusError && <p className="rewards-error">{bonusError}</p>}
        <div className="rewards-actions">
          <button type="button" onClick={() => onNavigate('bonus')}>Bonus details</button>
          <button type="button" onClick={() => onNavigate('gameStats')}>Game statistics</button>
        </div>
      </section>

      <section className="rewards-shortcuts sm-rewards-grid" aria-label="Bonus options">
        {shortcuts.map((item, index) => (
          <button key={item.label} className={'reward-shortcut reward-shortcut-' + index} onClick={item.action}>
            <span className="sm-reward-tile">{renderRewardShortcutIcon(item.icon)}</span>
            <b>{item.label}</b>
          </button>
        ))}
      </section>

      <section className="reward-feature-grid">
        <button className="reward-feature" onClick={comingSoon}>
          <span className="reward-art reward-art-gift"><HubIcon name="gift" /></span>
          <b>Gift codes</b>
          <small>Enter a reward code to check available gifts.</small>
          <strong>View gifts <span>›</span></strong>
        </button>
        <button className="reward-feature" onClick={comingSoon}>
          <span className="reward-art reward-art-calendar"><HubIcon name="bonus" /></span>
          <b>Attendance bonus</b>
          <small>Check back for sign-in rewards and special offers.</small>
          <strong>View rewards <span>›</span></strong>
        </button>
      </section>

      <button className="reward-event" onClick={comingSoon}>
        <span><HubIcon name="vip" /></span>
        <div><b>Special events</b><small>New SpinMaster 123 events and rewards will appear here.</small></div>
        <strong>›</strong>
      </button>
    </div>
  )
}

export function Activity({ u, onNavigate }) {
  return <RewardsLanding u={u} onNavigate={onNavigate} title="Activity" />
}

export function ActivityHistory({ u, initialTab = 'bets' }) {
  const [tab, setTab] = useState(initialTab)
  const [bets, setBets] = useState([])
  const [transactions, setTransactions] = useState([])
  const [requests, setRequests] = useState([])
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [recordFilter, setRecordFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('')

  async function loadActivity() {
    if (!u?.id) return
    setLoading(true)
    setLoadError('')
    try {
      const [betResult, transactionResult, requestResult] = await Promise.all([
        supabase.from('bets').select('id,game,amount,win_amount,details,created_at').eq('user_id', u.id).order('created_at', { ascending: false }).limit(200),
        supabase.from('transactions').select('id,type,amount,balance_after,details,created_at').eq('user_id', u.id).order('created_at', { ascending: false }).limit(200),
        supabase.from('requests').select('*').eq('user_id', u.id).in('type', ['deposit', 'withdraw']).order('created_at', { ascending: false }).limit(200)
      ])
      const firstError = betResult.error || transactionResult.error || requestResult.error
      if (firstError) {
        console.error('Activity history load error:', firstError)
        setLoadError('Could not load all activity. Please refresh to try again.')
      }
      setBets(betResult.data || [])
      setTransactions(transactionResult.data || [])
      setRequests(requestResult.data || [])
    } catch (error) {
      console.error('Activity history load error:', error)
      setLoadError('Could not load activity. Please refresh to try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setTab(initialTab)
    setPage(0)
    setRecordFilter('all')
    setDateFilter('')
    loadActivity()
  }, [u?.id, initialTab])

  const rows = tab === 'bets' ? bets
    : tab === 'transactions' ? transactions
      : requests.filter(request => request.type === tab)
  const filteredRows = rows.filter(row => {
    if (dateFilter && new Date(row.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) !== dateFilter) return false
    if (recordFilter === 'all') return true
    if (tab === 'bets') return recordFilter === 'wins' ? Number(row.win_amount) > Number(row.amount) : Number(row.win_amount) <= Number(row.amount)
    if (tab === 'transactions') return recordFilter === 'credits' ? Number(row.amount) > 0 : Number(row.amount) < 0
    return String(row.status || 'pending').toLowerCase() === recordFilter
  })
  const pageSize = 15
  const pages = Math.max(1, Math.ceil(filteredRows.length / pageSize))
  const shown = filteredRows.slice(page * pageSize, (page + 1) * pageSize)
  const pageTitle = tab === 'bets' ? 'Game history'
    : tab === 'transactions' ? 'Transaction history'
      : tab === 'deposit' ? 'Deposit history' : 'Withdrawal history'
  const filterOptions = tab === 'bets' ? [['all', 'All results'], ['wins', 'Wins'], ['losses', 'Losses']]
    : tab === 'transactions' ? [['all', 'All transactions'], ['credits', 'Credits'], ['debits', 'Debits']]
      : [['all', 'All statuses'], ['pending', 'Pending'], ['approved', 'Completed'], ['rejected', 'Rejected']]

  function chooseTab(nextTab) {
    setTab(nextTab)
    setPage(0)
    setRecordFilter('all')
    setDateFilter('')
  }

  return (
    <div className="activity-page">
      <div className="page-title"><div><h2>{pageTitle}</h2><p>Review your recent account history.</p></div><button onClick={loadActivity}>Refresh</button></div>
      <div className="activity-tabs">
        {[['bets', 'Game history'], ['transactions', 'Transactions'], ['deposit', 'Deposits'], ['withdraw', 'Withdrawals']].map(([key, label]) => (
          <button key={key} className={tab === key ? 'selected' : ''} onClick={() => chooseTab(key)}>{label}</button>
        ))}
      </div>
      <div className="history-filters">
        <select value={recordFilter} onChange={event => { setRecordFilter(event.target.value); setPage(0) }} aria-label="Filter history">
          {filterOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <input type="date" value={dateFilter} onChange={event => { setDateFilter(event.target.value); setPage(0) }} aria-label="Filter by date" />
      </div>
      {loadError && <p className="page-error">{loadError}</p>}
      <div className="history-records">
        {shown.map(row => {
          if (tab === 'bets') {
            const net = Number(row.win_amount || 0) - Number(row.amount || 0)
            const gameLabel = row.details?.period_title
              || GAMES.find(([key]) => key === row.game)?.[1]
              || String(row.game || 'Game').replace(/[_-]/g, ' ').replace(/^\w/, letter => letter.toUpperCase())
            return (
              <div className="activity-row" key={row.id}>
                <div>
                  <b className="history-game-title">
                    <GameWordmark gameKey={row.game} fallbackLabel={gameLabel} height={20} />
                    <span>· {net > 0 ? 'Win' : 'Loss'}</span>
                  </b>
                  <small>{new Date(row.created_at).toLocaleString()} · Bet ₹{f(row.amount)}</small>
                </div>
                <strong className={net > 0 ? 'positive' : 'negative'}>{net > 0 ? '+' : ''}₹{f(net)}</strong>
              </div>
            )
          }
          if (tab === 'transactions') {
            const amount = Number(row.amount || 0)
            const type = String(row.type || 'Transaction').toLowerCase()
            const game = row.details?.period_title
              || (row.details?.game === 'color'
                ? 'WIN GO'
                : row.details?.game
                  ? GAMES.find(([key]) => key === row.details.game)?.[1]
                    || String(row.details.game).replace(/[_-]/g, ' ').replace(/^\w/, letter => letter.toUpperCase())
                  : '')
            const typeLabels = {
              bet: 'Bet placed',
              bet_fee: 'Bet fee',
              bet_fee_refund: 'Bet fee refunded',
              win: 'Win',
              loss: 'Loss',
              refund: 'Refund',
              'deposit reward': 'Deposit reward',
              'deposit bonus claim': 'Deposit bonus claimed',
              'referral reward': 'Referral reward',
              withdraw_hold: 'Withdrawal hold',
              withdraw_hold_refunded: 'Withdrawal refunded',
              'withdraw refunded': 'Withdrawal refunded'
            }
            const reason = row.details?.reason
              || (game && ['bet', 'bet_fee', 'win', 'loss', 'refund', 'bet_fee_refund'].includes(type)
                ? `${game} · ${typeLabels[type]}`
                : typeLabels[type] || type.replace(/_/g, ' ').replace(/^\w/, letter => letter.toUpperCase()))
            const detail = row.details?.utr
              ? `UTR: ${row.details.utr}`
              : row.details?.upi
                ? `UPI: ${row.details.upi}`
                : row.details?.request_id
                  ? `Request: ${String(row.details.request_id).slice(0, 8)}`
                  : game && row.details?.bet_amount
                    ? `${game} · Bet ₹${f(row.details.bet_amount)}`
                    : game || row.type
            const signedAmount = `${amount >= 0 ? '+' : '−'}₹${f(Math.abs(amount))}`
            return (
              <article className="history-record" key={row.id}>
                <div className="history-record-heading">
                  <span><HubIcon name="transactions" /></span>
                  <b>{reason}</b>
                </div>
                <div className="history-record-details">
                  <div><span>Detail</span><b>{detail}</b></div>
                  <div><span>Time</span><b>{new Date(row.created_at).toLocaleString()}</b></div>
                  <div><span>Balance</span><b className={'history-balance ' + (amount >= 0 ? 'positive' : 'negative')}>{signedAmount}</b></div>
                </div>
              </article>
            )
          }
          const status = playerRequestStatus(row.status)
          return (
            <article className="history-record" key={row.id}>
              <div className="history-record-heading">
                <span><HubIcon name={tab === 'deposit' ? 'deposit' : 'withdraw'} /></span>
                <b>{tab === 'deposit' ? 'Deposit request' : 'Withdrawal request'}</b>
                <strong>₹{f(row.amount)}</strong>
              </div>
              <div className="history-record-details">
                <div><span>Detail</span><b>{row.upi_id || 'No reference provided'}</b></div>
                <div><span>Time</span><b>{new Date(row.created_at).toLocaleString()}</b></div>
                <div><span>Status</span><b className={`history-status status-${status.className}`}>{status.label}</b></div>
              </div>
            </article>
          )
        })}
        {!shown.length && <div className="activity-empty">{loading ? 'Loading activity…' : 'No activity found for these filters'}</div>}
      </div>
      {pages > 1 && (
        <div className="activity-pagination">
          <button disabled={page === 0} onClick={() => setPage(current => current - 1)}>Previous</button>
          <span>Page {page + 1} of {pages}</span>
          <button disabled={page + 1 >= pages} onClick={() => setPage(current => current + 1)}>Next</button>
        </div>
      )}
    </div>
  )
}

export function GameStatistics({ u, onBack }) {
  const [period, setPeriod] = useState('today')
  const [bets, setBets] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    if (!u?.id) return
    let active = true
    async function loadStatistics() {
      setLoading(true)
      setLoadError('')
      try {
        const { start, end } = getIndiaPeriodRange(period)
        const pageSize = 1000
        let offset = 0
        const allBets = []
        while (true) {
          const { data, error } = await supabase
            .from('bets')
            .select('id,game,amount,win_amount,created_at')
            .eq('user_id', u.id)
            .gte('created_at', start)
            .lt('created_at', end)
            .order('created_at', { ascending: true })
            .order('id', { ascending: true })
            .range(offset, offset + pageSize - 1)
          if (error) throw error
          const pageRows = data || []
          allBets.push(...pageRows)
          if (pageRows.length < pageSize) break
          offset += pageSize
        }
        if (active) setBets(allBets)
      } catch (error) {
        console.error('Game statistics load error:', error)
        if (active) setLoadError('Could not load game statistics. Please refresh to try again.')
      } finally {
        if (active) setLoading(false)
      }
    }
    loadStatistics()
    return () => { active = false }
  }, [u?.id, period])

  const totals = bets.reduce((summary, bet) => {
    summary.bet += Number(bet.amount || 0)
    summary.winning += Number(bet.win_amount || 0)
    return summary
  }, { bet: 0, winning: 0 })
  const gameStats = GAMES.map(([game, label]) => {
    const gameBets = bets.filter(bet => bet.game === game)
    return {
      game,
      label,
      bet: gameBets.reduce((total, row) => total + Number(row.amount || 0), 0),
      count: gameBets.length,
      winning: gameBets.reduce((total, row) => total + Number(row.win_amount || 0), 0)
    }
  })

  return (
    <div className="game-statistics-page">
      <div className="page-title game-statistics-title">
        <button type="button" onClick={onBack} aria-label="Back to account">‹</button>
        <div><h2>Game statistics</h2></div>
      </div>
      <div className="statistics-periods">
        {[['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['month', 'This month']].map(([key, label]) => (
          <button type="button" key={key} className={period === key ? 'selected' : ''} onClick={() => setPeriod(key)}>{label}</button>
        ))}
      </div>
      <section className="statistics-total">
        <strong>₹{f(totals.bet)}</strong>
        <span>Total bet</span>
      </section>
      {loadError && <p className="page-error">{loadError}</p>}
      <section className="statistics-games">
        {gameStats.map(stat => (
          <article className="statistics-game" key={stat.game}>
            <h3 className="statistics-game-heading">
              <GameWordmark gameKey={stat.game} fallbackLabel={stat.label} height={24} />
            </h3>
            <div><span>Total bet</span><strong>₹{f(stat.bet)}</strong></div>
            <div><span>Number of bets</span><strong>{stat.count}</strong></div>
            <div><span>Winning amount</span><strong className="statistics-winning">₹{f(stat.winning)}</strong></div>
          </article>
        ))}
        {!bets.length && !loading && <p className="statistics-empty">No bets recorded for this period.</p>}
        {loading && <p className="statistics-empty">Loading statistics…</p>}
      </section>
    </div>
  )
}

export function AccountHub({ u, isAdmin, onWallet, onActivity, onNavigate, onMessages, onSupport, onLogout }) {
  const comingSoon = () => toast('Coming soon')
  const accountOptions = [
    { icon: 'notifications', label: 'Notifications', action: () => onMessages('notifications') },
    { icon: 'announcement', label: 'Announcements', action: () => onMessages('announcements') },
    { icon: 'gift', label: 'Gifts', action: comingSoon },
    { icon: 'coupon', label: 'Top-up coupons', action: comingSoon },
    { icon: 'chart', label: 'Game statistics', action: () => onNavigate('gameStats') },
    { icon: 'language', label: 'Language', detail: 'English', action: comingSoon }
  ]
  const services = [
    { icon: 'settings', label: 'Settings', action: () => onNavigate('settings') },
    { icon: 'feedback', label: 'Feedback', action: comingSoon },
    { icon: 'support', label: 'Customer service', action: onSupport },
    { icon: 'guide', label: 'Beginner guide', action: comingSoon },
    { icon: 'about', label: 'About SpinMaster 123', action: comingSoon }
  ]

  return (
    <div className="account-page">
      <section className="account-hero">
        <div className="account-user">
          <div className="account-avatar">{String(u.username || u.name || 'R').slice(0, 1).toUpperCase()}</div>
          <div><b>{u.username || u.name || 'SpinMaster Player'}</b><small>+91 {u.phone}</small></div>
          <span className="account-tier">PLAYER</span>
        </div>
        <div className="account-balance">
          <span>Total balance</span>
          <strong>{u.hide_balance ? '••••••' : `₹${f(u.balance)}`}</strong>
          <button onClick={() => onWallet('d')}>Open wallet</button>
        </div>
      </section>

      <div className="account-shortcuts">
        {[
          ['wallet', 'Wallet', () => onWallet('d')],
          ['deposit', 'Deposit', () => onWallet('d')],
          ['withdraw', 'Withdraw', () => onWallet('w')],
          ['vip', 'VIP', comingSoon]
        ].map(([icon, label, action]) => (
          <button key={label} onClick={action}><span><HubIcon name={icon} /></span>{label}</button>
        ))}
      </div>

      <div className="account-history-grid">
        {[
          ['history', 'Game history', () => onActivity('bets')],
          ['transactions', 'Transactions', () => onActivity('transactions')],
          ['deposit', 'Deposit history', () => onActivity('deposit')],
          ['withdraw', 'Withdraw history', () => onActivity('withdraw')]
        ].map(([icon, label, action]) => (
          <button key={label} onClick={action}><span><HubIcon name={icon} /></span><b>{label}</b><small>View details</small></button>
        ))}
      </div>

      <section className="account-section">
        {accountOptions.map(option => (
          <button className="account-list-row" key={option.label} onClick={option.action}>
            <span className="account-option-icon"><HubIcon name={option.icon} /></span><b>{option.label}</b>
            {option.detail && <small>{option.detail}</small>}<span className="account-chevron">›</span>
          </button>
        ))}
      </section>

      <section className="account-section account-service">
        <h3>Service center</h3>
        <div>{services.map(service => (
          <button key={service.label} onClick={service.action}><span><HubIcon name={service.icon} /></span><small>{service.label}</small></button>
        ))}</div>
      </section>

      <section className="account-systems">
        <button onClick={() => onNavigate('wager')}><span><HubIcon name="wager" /></span><b>Wager requirement</b><strong>₹{f(u.bonus_needed || 0)}</strong></button>
        <button onClick={() => onNavigate('bonus')}><span><HubIcon name="bonus" /></span><b>Bonus balance</b><strong>₹{f(u.bonus_balance || 0)}</strong></button>
        <button onClick={() => onNavigate('vault')}><span><HubIcon name="vault" /></span><b>Vault</b><strong>₹{f(u.vault_balance || 0)}</strong></button>
        <button onClick={() => onNavigate('profile')}><span><HubIcon name="profile" /></span><b>Profile & stats</b><strong>›</strong></button>
      </section>

      {isAdmin && <button className="account-admin" onClick={() => onNavigate('admin')}>Open Admin Panel</button>}
      <button className="account-logout" onClick={onLogout}>Log out</button>
    </div>
  )
}

export function PromotionHub({ u, onNavigate, onSupport }) {
  const [origin, setOrigin] = useState('')
  const [metrics, setMetrics] = useState({
    directCount: 0,
    teamCount: 0,
    depositCount: 0,
    depositAmount: 0,
    depositPeople: 0,
    totalCommission: 0,
    yesterdayCommission: 0
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const shortCode = u?.id ? String(u.id).replace(/-/g, '').slice(0, 8).toUpperCase() : ''
  const referralLink = u?.id && origin ? `${origin}/?ref=${encodeURIComponent(u.id)}` : ''
  const shortReferralLink = shortCode && origin ? `${origin.replace(/^https?:\/\//, '')}/?r=${shortCode}` : ''

  useEffect(() => {
    setOrigin(window.location.origin)
  }, [])

  useEffect(() => {
    if (!u?.id) {
      setLoading(false)
      return
    }
    let active = true
    async function loadAgencyData() {
      setLoading(true)
      setError('')
      try {
        const { data: directRows, error: directError } = await supabase
          .from('users')
          .select('id')
          .eq('referred_by', u.id)
        if (directError) throw directError

        const directIds = (directRows || []).map(row => row.id).filter(Boolean)
        const { start, end } = getIndiaPeriodRange('yesterday')
        const teamQuery = directIds.length
          ? supabase.from('users').select('id').in('referred_by', directIds)
          : Promise.resolve({ data: [], error: null })
        const depositQuery = directIds.length
          ? supabase.from('transactions').select('user_id,amount').in('user_id', directIds).eq('type', 'Deposit').limit(2000)
          : Promise.resolve({ data: [], error: null })
        const [teamResult, depositResult, rewardResult] = await Promise.all([
          teamQuery,
          depositQuery,
          supabase.from('transactions')
            .select('amount,created_at')
            .eq('user_id', u.id)
            .eq('type', 'Referral reward')
            .limit(2000)
        ])
        const queryError = teamResult.error || depositResult.error || rewardResult.error
        if (queryError) throw queryError
        if (!active) return

        const deposits = depositResult.data || []
        const rewards = rewardResult.data || []
        const depositingPeople = new Set(deposits.map(row => row.user_id).filter(Boolean))
        setMetrics({
          directCount: directIds.length,
          teamCount: directIds.length + (teamResult.data || []).length,
          depositCount: deposits.length,
          depositAmount: deposits.reduce((total, row) => total + Number(row.amount || 0), 0),
          depositPeople: depositingPeople.size,
          totalCommission: rewards.reduce((total, row) => total + Number(row.amount || 0), 0),
          yesterdayCommission: rewards
            .filter(row => row.created_at >= start && row.created_at < end)
            .reduce((total, row) => total + Number(row.amount || 0), 0)
        })
      } catch (loadError) {
        console.error('Agency data load error:', loadError)
        if (active) setError('Agency statistics could not be loaded. Please refresh and try again.')
      } finally {
        if (active) setLoading(false)
      }
    }
    loadAgencyData()
    return () => { active = false }
  }, [u?.id, refreshKey])

  async function copyValue(value, label) {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      toast(`${label} copied`)
    } catch (copyError) {
      console.error(`Agency ${label.toLowerCase()} copy error:`, copyError)
      toast(`Could not copy ${label.toLowerCase()}; select and copy it manually`)
    }
  }

  const infoContent = info === 'rules'
    ? 'Share your invitation link with new players. Referral rewards are credited only when an eligible referred player makes an approved deposit.'
    : info === 'ratio'
      ? `Current referral reward: ${REFERRAL_REWARD_PERCENT}% of eligible approved deposits.`
      : `Direct subordinates: ${metrics.directCount}. Team subordinates: ${metrics.teamCount}.`

  return (
    <div className="promotion-page agency-page">
      <div className="agency-hero">
        <div className="agency-eyebrow agency-logo-split">
          <span className="agency-white-word">AGENCY</span>
          <SpinMasterLogo size="sm" />
        </div>
        <p>Invite players and track your referral activity.</p>
        <div className="agency-yesterday">
          <span>Yesterday&apos;s commission</span>
          <strong>{loading ? '…' : `₹${f(metrics.yesterdayCommission)}`}</strong>
        </div>
      </div>

      {error && <p className="page-error">{error}</p>}

      <div className="agency-stat-grid">
        <article className="agency-stat">
          <span>Direct subordinates</span>
          <strong>{loading ? '…' : metrics.directCount}</strong>
        </article>
        <article className="agency-stat">
          <span>Team subordinates</span>
          <strong>{loading ? '…' : metrics.teamCount}</strong>
        </article>
        <article className="agency-stat">
          <span>Total commission</span>
          <strong>{loading ? '…' : `₹${f(metrics.totalCommission)}`}</strong>
        </article>
        <article className="agency-stat">
          <span>Referral rate</span>
          <strong>{REFERRAL_REWARD_PERCENT}%</strong>
        </article>
      </div>

      <section className="agency-invite">
        <div>
          <span className="agency-section-label">Invitation code</span>
          <strong className="agency-code">{shortCode || '—'}</strong>
        </div>
        <button type="button" onClick={() => copyValue(u?.id, 'Invitation code')} disabled={!u?.id}>Copy code</button>
        <label htmlFor="agency-invite-link">Invitation link</label>
        <input id="agency-invite-link" readOnly value={shortReferralLink || referralLink} onFocus={event => event.target.select()} />
        <button type="button" className="agency-copy-link" onClick={() => copyValue(referralLink, 'Invitation link')} disabled={!referralLink}>Copy invitation link</button>
      </section>

      <section className="agency-summary">
        <div className="agency-section-heading"><b>Promotion data</b><button type="button" onClick={() => { setError(''); setLoading(true); setRefreshKey(key => key + 1) }}>Refresh</button></div>
        <div className="agency-summary-row"><span>Direct deposits</span><b>{loading ? '…' : metrics.depositCount}</b></div>
        <div className="agency-summary-row"><span>Players who deposited</span><b>{loading ? '…' : metrics.depositPeople}</b></div>
        <div className="agency-summary-row"><span>Deposit amount</span><b>{loading ? '…' : `₹${f(metrics.depositAmount)}`}</b></div>
        <div className="agency-summary-row"><span>All-time commission</span><b>{loading ? '…' : `₹${f(metrics.totalCommission)}`}</b></div>
      </section>

      <section className="agency-menu">
        <button type="button" onClick={() => setInfo('subordinates')}><span>Subordinate data</span><b>›</b></button>
        <button type="button" onClick={() => onNavigate('referral')}><span>Commission details</span><b>›</b></button>
        <button type="button" onClick={() => setInfo('rules')}><span>Invitation rules</span><b>›</b></button>
        <button type="button" onClick={() => onSupport ? onSupport() : toast('Support is unavailable right now')}><span>Agent line customer service</span><b>›</b></button>
        <button type="button" onClick={() => setInfo('ratio')}><span>Rebate ratio</span><b>{REFERRAL_REWARD_PERCENT}%</b></button>
      </section>

      {info && (
        <div className="color-modal-backdrop" onClick={() => setInfo('')}>
          <section className="color-instructions agency-info-modal" role="dialog" aria-modal="true" onClick={event => event.stopPropagation()}>
            <button type="button" className="color-instructions-close" aria-label="Close" onClick={() => setInfo('')}>×</button>
            <h2>{info === 'rules' ? 'Invitation rules' : info === 'ratio' ? 'Rebate ratio' : 'Subordinate data'}</h2>
            <p>{infoContent}</p>
            <button type="button" className="p" style={{ width: '100%', marginTop: 12 }} onClick={() => setInfo('')}>Close</button>
          </section>
        </div>
      )}
    </div>
  )
}

export function Support({ u, onBack }) {
  const [conversations, setConversations] = useState([])
  const [previews, setPreviews] = useState({})
  const [selectedConversationId, setSelectedConversationId] = useState(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [viewportStyle, setViewportStyle] = useState(undefined)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return
    const vv = window.visualViewport
    const update = () => {
      const h = Math.max(260, Math.round(vv.height))
      setViewportStyle({
        height: `${h}px`,
        top: '0px',
        bottom: 'auto'
      })
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [creating, setCreating] = useState(false)
  const [loadingConversations, setLoadingConversations] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [chatError, setChatError] = useState('')
  const messagesEndRef = useRef(null)

  async function supportRequest(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      credentials: 'same-origin',
      headers: {
        ...(options.headers || {}),
        ...(options.body ? { 'Content-Type': 'application/json' } : {})
      }
    })
    let result
    try {
      result = await response.json()
    } catch {
      result = {}
    }
    if (!response.ok) {
      const error = new Error(result.error || 'Support request failed.')
      error.status = response.status
      throw error
    }
    return result
  }

  function supportErrorMessage(error) {
    if (error?.status === 401) return 'Please sign out and sign in again to activate secure support chat.'
    if (error?.status === 503) return error.message
    return error?.message || 'An unexpected database error occurred.'
  }

  const loadConversations = async (showLoading = false) => {
    if (!u?.id) {
      return
    }
    if (showLoading) setLoadingConversations(true)
    try {
      const { conversations: rows, previews } = await supportRequest('/api/support/conversations')
      setConversations(rows)
      setPreviews(previews || {})
      setSelectedConversationId(current => (
        rows.some(conversation => conversation.id === current) ? current : rows[0]?.id || null
      ))
      setChatError('')
    } catch (error) {
      console.error('Support conversations load error:', error)
      setChatError(supportErrorMessage(error))
    } finally {
      if (showLoading) setLoadingConversations(false)
    }
  }

  useEffect(() => {
    loadConversations(true)
    const timer = setInterval(() => loadConversations(), 10000)
    return () => {
      clearInterval(timer)
    }
  }, [u?.id])

  const loadMessages = async (conversationId, showLoading = false) => {
    if (!conversationId) {
      setMessages([])
      return
    }
    if (showLoading) setLoadingMessages(true)
    try {
      const { messages: data } = await supportRequest(
        `/api/support/messages?conversationId=${encodeURIComponent(conversationId)}`
      )
      setMessages(data || [])
      setChatError('')
    } catch (error) {
      console.error('Support messages load error:', error)
      setChatError(supportErrorMessage(error))
    } finally {
      if (showLoading) setLoadingMessages(false)
    }
  }

  useEffect(() => {
    if (!selectedConversationId) {
      setMessages([])
      return
    }
    loadMessages(selectedConversationId, true)
    const timer = setInterval(() => loadMessages(selectedConversationId), 10000)
    return () => clearInterval(timer)
  }, [selectedConversationId, u?.id])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  async function createConversation() {
    if (!u?.id || creating) return
    setCreating(true)
    try {
      const { conversation: data } = await supportRequest('/api/support/conversations', { method: 'POST' })
      setConversations(current => [data, ...current.filter(item => item.id !== data.id)])
      setSelectedConversationId(data.id)
      setHistoryOpen(false)
      setMessages([])
      setDraft('')
      setChatError('')
    } catch (error) {
      console.error('Support conversation creation error:', error)
      setChatError(supportErrorMessage(error))
    } finally {
      setCreating(false)
    }
  }

  async function send() {
    const message = draft.trim()
    if (!message || sending || creating || loadingMessages || !u?.id) return
    setSending(true)
    try {
      let conversationId = selectedConversationId
      if (!conversationId) {
        setCreating(true)
        try {
          const { conversation: data } = await supportRequest('/api/support/conversations', { method: 'POST' })
          conversationId = data.id
          setConversations(current => [data, ...current.filter(item => item.id !== data.id)])
          setSelectedConversationId(data.id)
          setHistoryOpen(false)
          setMessages([])
        } finally {
          setCreating(false)
        }
      }

      await supportRequest('/api/support/messages', {
        method: 'POST',
        body: JSON.stringify({ conversationId, message })
      })

      setDraft('')
      setChatError('')
      await Promise.all([
        loadMessages(conversationId),
        loadConversations()
      ])
    } catch (error) {
      console.error('Support message send error:', error)
      setChatError(supportErrorMessage(error))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="support-page" style={viewportStyle}>
      <section className="support-chat-card">
        <header className="support-header">
          <button type="button" className="support-back" onClick={onBack} aria-label="Back to the site">‹</button>
          <div className="support-header-copy">
            <SpinMasterLogo size="sm" />
            <small>Support · We’re here to help</small>
          </div>
          <button type="button" className="support-history-toggle" onClick={() => setHistoryOpen(open => !open)}>
            {historyOpen ? 'Close history' : `History (${conversations.length})`}
          </button>
          <button type="button" className="support-new-chat" onClick={createConversation} disabled={creating || sending}>
            {creating ? 'Starting…' : '+ New chat'}
          </button>
        </header>
        {historyOpen && (
          <aside className="support-history-drawer" aria-label="Previous support conversations">
          {loadingConversations && !conversations.length && <div className="support-state">Loading your chats…</div>}
          {!loadingConversations && !conversations.length && !chatError && <div className="support-state">No previous chats yet.</div>}
          {conversations.map(conversation => {
            const preview = previews[conversation.id]
            return (
              <button
                type="button"
                key={conversation.id}
                className={`support-conversation ${selectedConversationId === conversation.id ? 'selected' : ''}`}
                onClick={() => {
                  setSelectedConversationId(conversation.id)
                  setHistoryOpen(false)
                  setMessages([])
                }}
              >
                <b>Support chat</b>
                <span>{preview?.message || 'New conversation'}</span>
                <time>{new Date(preview?.created_at || conversation.created_at).toLocaleString()}</time>
              </button>
            )
          })}
          </aside>
        )}
        <div className="support-messages" aria-live="polite">
          {loadingMessages && !messages.length && <div className="support-state">Loading conversation…</div>}
          {!selectedConversationId && !loadingConversations && !chatError && (
            <div className="support-welcome">Hi! Type a message below to start a chat and our team will get back to you here.</div>
          )}
          {selectedConversationId && !messages.length && !loadingMessages && !chatError && (
            <div className="support-welcome">Hi! Send us a message and our team will get back to you here.</div>
          )}
          {messages.map(item => {
            const fromPlayer = item.sender_role === 'user'
            return (
              <div key={item.id} className={'support-message ' + (fromPlayer ? 'support-message-player' : 'support-message-team')}>
                <div>{item.message}</div>
                <time>{new Date(item.created_at).toLocaleString()}</time>
              </div>
            )
          })}
          {chatError && <div className="support-error" role="alert">{chatError}</div>}
          <div ref={messagesEndRef} />
        </div>
        <form className="support-compose" onSubmit={event => { event.preventDefault(); send() }}>
          <textarea
            value={draft}
            onChange={event => setDraft(event.target.value)}
            onFocus={() => setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 180)}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                send()
              }
            }}
            placeholder="Type a message…"
            rows={1}
            maxLength={2000}
            disabled={!u?.id || creating || loadingMessages || sending}
            aria-label="Type a support message"
          />
          <button type="submit" className="support-send" disabled={!u?.id || creating || sending || loadingMessages || !draft.trim()} aria-label="Send message">
            {sending ? '…' : (
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="M13 6l6 6-6 6" />
              </svg>
            )}
          </button>
        </form>
      </section>
    </div>
  )
}

export function Vault({ u }) {
  const [a, setA] = useState('')
  async function move(lock) {
    const x = +a; if (!(x > 0)) return
    if (lock) { if (x > u.balance) return toast('Low balance') }
    else { if (x > u.vault_balance) return toast('Not enough in vault') }
    
    const newBal = lock ? u.balance - x : u.balance + x
    const newVault = lock ? u.vault_balance + x : u.vault_balance - x
    
    const { error } = await supabase
      .from('users')
      .update({ balance: newBal, vault_balance: newVault })
      .eq('id', u.id)
    
    if (error) return toast('Failed')
    await refreshUser()
    setA('')
  }
  return (
    <div className="vault-page">
      <div className="page-title"><div><h2>Vault</h2><p>Safely store funds away from your betting balance.</p></div></div>
      <section className="vault-hero">
        <small>Vault balance</small>
        <strong>₹{f(u.vault_balance)}</strong>
        <div className="vault-wallet-row">
          <span>Wallet available</span>
          <b>₹{f(u.balance)}</b>
        </div>
      </section>
      <section className="card vault-form-card">
        <label className="wallet-field-label">Transfer amount (₹)</label>
        <div className="wallet-amount-grid" style={{ marginBottom: 10 }}>
          {[100, 500, 1000, 5000].map(v => (
            <button type="button" key={v} className={Number(a) === v ? 'selected' : ''} onClick={() => setA(String(v))}>₹{v >= 1000 ? `${v / 1000}k` : v}</button>
          ))}
        </div>
        <input type="number" placeholder="Enter amount" value={a} onChange={(e) => setA(e.target.value)} />
        <div className="vault-actions">
          <button type="button" className="p" onClick={() => move(true)}>Lock into Vault</button>
          <button type="button" className="vault-withdraw-btn" onClick={() => move(false)}>Withdraw</button>
        </div>
      </section>
    </div>
  )
}

export function Wager({ u, me }) {
  const needed = Math.max(0, Number(u.bonus_needed || 0))
  const wagered = Math.max(0, Number(u.total_wagered || 0))
  const target = Math.max(1, wagered + needed)
  const pct = Math.min(100, Math.round((wagered / target) * 100))
  const unlocked = needed <= 0

  return (
    <div className="wager-page">
      <div className="page-title"><div><h2>Wager</h2><p>Track your withdrawal unlock progress.</p></div></div>
      <section className="wager-hero">
        <span className={`wager-status-pill${unlocked ? ' is-open' : ''}`}>{unlocked ? 'WITHDRAWAL UNLOCKED' : 'LOCKED'}</span>
        <small>Remaining to wager</small>
        <strong>₹{f(needed)}</strong>
        <div className="wager-progress-track">
          <div className="wager-progress-fill" style={{ width: `${unlocked ? 100 : pct}%` }} />
        </div>
        <div className="wager-stats-row">
          <div><small>Wagered</small><b>₹{f(wagered)}</b></div>
          <div><small>Progress</small><b>{unlocked ? '100%' : `${pct}%`}</b></div>
        </div>
      </section>
      <div className="card wager-note-card">
        <b>How wagering works</b>
        <p className="small">Place bets across any game to complete your remaining wager requirement. Once it reaches ₹0.00, withdrawals are unlocked automatically.</p>
      </div>
    </div>
  )
}

export function Bonus({ u }) {
  const [claiming, setClaiming] = useState(false)

  async function claimBonus() {
    if (claiming) return
    setClaiming(true)
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const { data: latestUser, error: loadError } = await supabase
          .from('users')
          .select('balance,bonus_balance')
          .eq('id', u.id)
          .maybeSingle()
        if (loadError || !latestUser) {
          console.error('Bonus claim balance lookup error:', loadError)
          toast('Could not load your bonus balance. Please try again.')
          return
        }

        const amount = Number(latestUser.bonus_balance || 0)
        if (!(amount > 0)) {
          await refreshUser()
          toast('No deposit bonus is available to claim')
          return
        }

        const balance = Number(latestUser.balance || 0)
        const nextBalance = Number((balance + amount).toFixed(2))
        let claimQuery = supabase
          .from('users')
          .update({ balance: nextBalance, bonus_balance: 0, updated_at: new Date().toISOString() })
          .eq('id', u.id)
        claimQuery = latestUser.balance == null
          ? claimQuery.is('balance', null)
          : claimQuery.eq('balance', latestUser.balance)
        claimQuery = latestUser.bonus_balance == null
          ? claimQuery.is('bonus_balance', null)
          : claimQuery.eq('bonus_balance', latestUser.bonus_balance)
        const { data: claimedUser, error: claimError } = await claimQuery.select('id').maybeSingle()
        if (claimError) {
          console.error('Bonus claim update error:', claimError)
          toast('Could not claim your bonus. Please try again.')
          return
        }
        if (!claimedUser) continue

        const { error: transactionError } = await supabase.from('transactions').insert({
          user_id: u.id,
          type: 'Deposit bonus claim',
          amount,
          balance_after: nextBalance,
          details: { source: 'deposit_bonus_claim' }
        })
        await refreshUser()
        if (transactionError) {
          console.error('Bonus claim transaction log error:', transactionError)
          toast('Bonus claimed, but the transaction history could not be saved.')
        } else {
          toast('₹' + f(amount) + ' bonus claimed to your wallet')
        }
        return
      }

      toast('Your bonus changed while claiming. Please try again.')
    } catch (error) {
      console.error('Bonus claim error:', error)
      toast('Could not claim your bonus. Please try again.')
    } finally {
      setClaiming(false)
    }
  }

  const available = Number(u.bonus_balance || 0)
  return (
    <div className="bonus-details-page">
      <div className="page-title"><div><h2>Bonus details</h2><p>Claim eligible bonuses straight to your wallet.</p></div></div>
      <section className="bonus-claim-card bonus-hero-v2">
        <span className="bonus-claim-icon"><HubIcon name="bonus" /></span>
        <span className={`wager-status-pill${available > 0 ? ' is-open' : ''}`}>{available > 0 ? 'READY TO CLAIM' : 'NO PENDING BONUS'}</span>
        <small>Available to claim</small>
        <strong>₹{f(available)}</strong>
        <p>Eligible bonuses appear here until you claim them into your main wallet balance.</p>
        <button className="wallet-submit" onClick={claimBonus} disabled={claiming || available <= 0}>
          {claiming ? 'Claiming…' : available > 0 ? 'Claim bonus' : 'No bonus available'}
        </button>
      </section>
    </div>
  )
}

export function NotificationCenter({ u, announcements = [], initialTab = 'notifications' }) {
  const [tab, setTab] = useState(initialTab)
  const [requests, setRequests] = useState([])
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    if (!u?.id) return
    let active = true
    async function loadMessages() {
      setLoading(true)
      setLoadError('')
      try {
        const [requestResult, transactionResult] = await Promise.all([
          supabase.from('requests').select('*')
            .eq('user_id', u.id).in('type', ['deposit', 'withdraw']).order('updated_at', { ascending: false }).limit(100),
          supabase.from('transactions').select('id,type,amount,created_at')
            .eq('user_id', u.id).order('created_at', { ascending: false }).limit(100)
        ])
        if (!active) return
        if (requestResult.error) console.error('Notification request load error:', requestResult.error)
        if (transactionResult.error) console.error('Notification transaction load error:', transactionResult.error)
        setRequests(requestResult.data || [])
        setTransactions(transactionResult.data || [])
        setLoadError(requestResult.error || transactionResult.error ? 'Some notifications could not be loaded.' : '')
      } catch (error) {
        console.error('Notification load error:', error)
        if (active) setLoadError('Could not load notifications. Please try again.')
      } finally {
        if (active) setLoading(false)
      }
    }
    loadMessages()
    return () => { active = false }
  }, [u?.id])

  const requestNotifications = requests
    .filter(request => ['approved', 'rejected'].includes(String(request.status || '').toLowerCase()))
    .map(request => {
      const type = String(request.type).toLowerCase()
      const status = String(request.status).toLowerCase()
      const amount = Number(request.amount || 0)
      const isDeposit = type === 'deposit'
      const statusLabel = status === 'approved' ? 'completed' : status
      const heading = `${isDeposit ? 'Deposit' : 'Withdrawal'} ${statusLabel}`
      const body = status === 'approved'
        ? isDeposit
        ? `Your deposit of ₹${f(amount)} was completed.`
        : `Your withdrawal of ₹${f(amount)} was completed.`
        : `Your ${isDeposit ? 'deposit' : 'withdrawal'} request for ₹${f(amount)} was rejected.`
      return { id: `request-${request.id}`, heading, body, created_at: request.updated_at || request.created_at }
    })
  const transactionNotifications = transactions.flatMap(transaction => {
    const type = String(transaction.type || '').toLowerCase()
    const amount = Number(transaction.amount || 0)
    if (type === 'referral reward') {
      return [{ id: `transaction-${transaction.id}`, heading: 'Referral reward', body: `₹${f(amount)} referral reward was added to your wallet.`, created_at: transaction.created_at }]
    }
    if (type === 'deposit bonus claim') {
      return [{ id: `transaction-${transaction.id}`, heading: 'Deposit bonus claimed', body: `₹${f(amount)} deposit bonus was claimed to your wallet.`, created_at: transaction.created_at }]
    }
    if (type === 'deposit reward') {
      return [{ id: `transaction-${transaction.id}`, heading: 'Deposit bonus credited', body: `₹${f(amount)} deposit bonus was credited to your wallet.`, created_at: transaction.created_at }]
    }
    return []
  })
  const notifications = [
    {
      id: 'welcome',
      heading: 'Welcome to SpinMaster 123',
      body: 'Thanks for joining us. Explore the games, review your account activity, and contact support whenever you need help.',
      created_at: u.created_at || new Date().toISOString()
    },
    ...[
    ...(Number(u.bonus_balance || 0) > 0 ? [{
      id: 'claimable-bonus',
      heading: 'Deposit bonus available',
      body: `₹${f(u.bonus_balance)} is ready to claim from Bonus details.`,
      created_at: new Date().toISOString()
    }] : []),
    ...requestNotifications,
    ...transactionNotifications
    ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  ]
  const activeAnnouncements = (Array.isArray(announcements) ? announcements : [])
    .filter(announcement => announcement && announcement.active !== false)
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())

  return (
    <div className="notification-page">
      <div className="page-title"><div><h2>{tab === 'notifications' ? 'Notification' : 'Announcements'}</h2><p>Updates about your account and SpinMaster 123.</p></div></div>
      <div className="notification-tabs" role="tablist" aria-label="Messages">
        <button type="button" role="tab" aria-selected={tab === 'notifications'} className={tab === 'notifications' ? 'selected' : ''} onClick={() => setTab('notifications')}>Notifications</button>
        <button type="button" role="tab" aria-selected={tab === 'announcements'} className={tab === 'announcements' ? 'selected' : ''} onClick={() => setTab('announcements')}>Announcements</button>
      </div>
      {loadError && tab === 'notifications' && <p className="page-error">{loadError}</p>}
      <div className="notification-list">
        {tab === 'notifications' ? (
          <>
            {notifications.map(item => (
              <article className="notification-card" key={item.id}>
                <div className="notification-card-heading"><span><HubIcon name="notifications" /></span><b>{item.heading}</b></div>
                <p>{item.body}</p>
                <time>{new Date(item.created_at).toLocaleString()}</time>
              </article>
            ))}
            {loading && <div className="activity-empty">Loading notifications…</div>}
          </>
        ) : (
          <>
            {activeAnnouncements.map(item => (
              <article className="notification-card announcement-card" key={item.id}>
                <div className="notification-card-heading"><span><HubIcon name="announcement" /></span><b>{item.heading}</b></div>
                <p>{item.body}</p>
                {item.created_at && <time>{new Date(item.created_at).toLocaleString()}</time>}
              </article>
            ))}
            {!activeAnnouncements.length && <div className="activity-empty">No announcements at this time.</div>}
          </>
        )}
      </div>
    </div>
  )
}

export function Referral({ u }) {
  const [referralLink, setReferralLink] = useState('')
  const [referralCount, setReferralCount] = useState(0)
  const [earnings, setEarnings] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!u?.id) return
    setReferralLink(`${window.location.origin}/?ref=${encodeURIComponent(u.id)}`)

    let active = true
    async function loadReferralEarnings() {
      setLoading(true)
      setError('')
      const { data, error: queryError } = await supabase
        .from('transactions')
        .select('amount,details')
        .eq('user_id', u.id)
        .eq('type', 'Referral reward')
      if (!active) return
      if (queryError) {
        console.error('Referral earnings load error:', queryError)
        setError('Could not load referral earnings')
        setLoading(false)
        return
      }

      const referredPlayers = new Set((data || []).map(row => row.details?.referred_user_id).filter(Boolean))
      setReferralCount(referredPlayers.size)
      setEarnings((data || []).reduce((total, row) => total + Number(row.amount || 0), 0))
      setLoading(false)
    }
    loadReferralEarnings()

    return () => { active = false }
  }, [u?.id])

  async function copyReferralLink() {
    try {
      await navigator.clipboard.writeText(referralLink)
      toast('Referral link copied')
    } catch (copyError) {
      console.error('Referral link copy error:', copyError)
      toast('Could not copy the link; select and copy it manually')
    }
  }

  return (
    <div className="card">
      <b>Refer &amp; Earn</b>
      <p className="small">Earn {REFERRAL_REWARD_PERCENT}% of every approved deposit made by a player who joins using your link.</p>
      <label>Your referral link</label>
      <input readOnly value={u?.id && referralLink ? `${referralLink.split('/?ref=')[0].replace(/^https?:\/\//, '')}/?r=${String(u.id).replace(/-/g, '').slice(0, 8).toUpperCase()}` : ''} onFocus={event => event.target.select()} />
      <button className="p" style={{ width: '100%', marginTop: 10 }} onClick={copyReferralLink} disabled={!referralLink}>
        Copy referral link
      </button>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>
        <span>Players who deposited</span>
        <b>{loading ? '…' : referralCount}</b>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
        <span>Referral earnings</span>
        <b>{loading ? '…' : `₹${f(earnings)}`}</b>
      </div>
      {error && <p className="small" style={{ color: 'var(--bad)' }}>{error}</p>}
    </div>
  )
}

export function Profile({ u, me }) {
  const totalBets = Number(u.total_bets || 0)
  const totalWins = Number(u.total_wins || 0)
  const winRate = totalBets > 0 ? Math.round((totalWins / totalBets) * 100) : 0
  const pnl = Number(u.pnl || 0)
  const initial = String(u.username || u.name || 'P').slice(0, 1).toUpperCase()

  return (
    <div className="profile-stats-page">
      <div className="page-title"><div><h2>Profile Stats</h2><p>Your account overview and performance.</p></div></div>

      <section className="profile-stats-hero">
        <div className="profile-stats-avatar">{initial}</div>
        <div className="profile-stats-id">
          <b>{u.username || u.name || 'SpinMaster Player'}</b>
          <small>+91 {u.phone}</small>
        </div>
        <span className="account-tier">PLAYER</span>
      </section>

      <section className="profile-kpi-grid">
        <div className="profile-kpi-card">
          <small>Total Bets</small>
          <strong>{totalBets}</strong>
        </div>
        <div className="profile-kpi-card">
          <small>Total Wins</small>
          <strong>{totalWins}</strong>
        </div>
        <div className="profile-kpi-card">
          <small>Win Rate</small>
          <strong>{winRate}%</strong>
        </div>
      </section>

      <section className="profile-pnl-card">
        <div>
          <small>Total Profit / Loss (PnL)</small>
          <strong className={pnl >= 0 ? 'positive' : 'negative'}>
            {pnl >= 0 ? '+' : '−'}₹{f(Math.abs(pnl))}
          </strong>
        </div>
        <span className={`profile-pnl-badge${pnl >= 0 ? ' is-up' : ' is-down'}`}>
          {pnl >= 0 ? 'IN PROFIT' : 'NET LOSS'}
        </span>
      </section>

      <section className="profile-info-card">
        <div className="profile-info-row"><span>Phone Number</span><b>+91 {u.phone}</b></div>
        <div className="profile-info-row"><span>Display Name</span><b>{u.username || u.name || '—'}</b></div>
        <div className="profile-info-row"><span>Wallet Balance</span><b>₹{f(u.balance || 0)}</b></div>
        <div className="profile-info-row"><span>Total Wagered</span><b>₹{f(u.total_wagered || 0)}</b></div>
      </section>
    </div>
  )
}

export function Settings({ u, onLogout }) {
  const [oldPw, setOldPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [loading, setLoading] = useState(false)

  async function handlePasswordChange(e) {
    e.preventDefault()
    if (!oldPw) return toast('Enter current password')
    if (newPw.length < 6) return toast('New password must be at least 6 characters')
    if (newPw !== confirmPw) return toast('New passwords do not match')

    setLoading(true)
    try {
      const res = await changePassword(oldPw, newPw)
      if (res.error) {
        toast(res.error)
      } else {
        toast('Password changed successfully!')
        setOldPw('')
        setNewPw('')
        setConfirmPw('')
      }
    } catch (err) {
      toast('Failed to change password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <div className="card">
        <b>Account Details</b>
        <div style={{ margin: '10px 0', fontSize: 13, lineHeight: 1.8 }}>
          <div>Phone: <b style={{ color: 'var(--ac)' }}>{u.phone}</b></div>
          <div>Username: <b>{u.username || 'Player'}</b></div>
          <div>Joined: <span style={{ color: 'var(--mut)' }}>{u.created_at ? new Date(u.created_at).toLocaleDateString() : 'Active'}</span></div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <b>Change Password</b>
        <p className="small">Ensure your account is protected with a strong password</p>
        <form onSubmit={handlePasswordChange} style={{ marginTop: 10 }}>
          <label>Current Password</label>
          <input 
            type="password" 
            placeholder="Enter current password" 
            value={oldPw} 
            onChange={(e) => setOldPw(e.target.value)} 
          />

          <label style={{ marginTop: 8 }}>New Password</label>
          <input 
            type="password" 
            placeholder="Min 6 characters" 
            value={newPw} 
            onChange={(e) => setNewPw(e.target.value)} 
          />

          <label style={{ marginTop: 8 }}>Confirm New Password</label>
          <input 
            type="password" 
            placeholder="Re-enter new password" 
            value={confirmPw} 
            onChange={(e) => setConfirmPw(e.target.value)} 
          />

          <button 
            type="submit" 
            className="p" 
            style={{ width: '100%', marginTop: 14 }} 
            disabled={loading}
          >
            {loading ? 'Updating Password...' : 'Change Password'}
          </button>
        </form>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <b>Log Out</b>
        <p className="small">Sign out of your account on this device</p>
        <button style={{ width: '100%', marginTop: 12, background: 'var(--bad)' }} onClick={onLogout}>
          Log Out
        </button>
      </div>
    </>
  )
}
