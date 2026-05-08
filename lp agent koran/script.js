const PAPER_PRICE = 6500;
const AUTORENEWAL_PRICE = 5800;
const WEEKLY_PRICE = 6200;
const SERVICE_FEE = 0;

const areaRules = {
  jakarta: {
    status: "available",
    agent: "Agen Palmerah",
    eta: "Estimasi sampai sebelum 08.00 WIB",
    shipping: 8000,
    copy: "Area pengiriman masuk jangkauan agen Palmerah.",
  },
  tangerang: {
    status: "available",
    agent: "Agen Gading Serpong",
    eta: "Estimasi sampai 08.00-10.00 WIB",
    shipping: 12000,
    copy: "Agen tersedia untuk area utama Tangerang dan sekitarnya.",
  },
  bekasi: {
    status: "available",
    agent: "Agen Bekasi Barat",
    eta: "Estimasi sampai 08.00-10.00 WIB",
    shipping: 13000,
    copy: "Agen tersedia dengan kuota pengiriman pagi terbatas.",
  },
  depok: {
    status: "limited",
    agent: "Agen Depok Margonda",
    eta: "Butuh konfirmasi slot dari hotline",
    shipping: 14000,
    copy: "Agen ada, tetapi slot harian perlu dikonfirmasi dulu.",
  },
  bogor: {
    status: "limited",
    agent: "Agen Bogor Kota",
    eta: "Butuh konfirmasi slot dari hotline",
    shipping: 16000,
    copy: "Pengiriman tersedia untuk beberapa kecamatan utama.",
  },
  bandung: {
    status: "unavailable",
    agent: "Belum ada agen aktif",
    eta: "Hotline akan menawarkan alternatif produk",
    shipping: 0,
    copy: "Area belum memiliki agen koran cetak harian aktif.",
  },
  surabaya: {
    status: "unavailable",
    agent: "Belum ada agen aktif",
    eta: "Hotline akan menawarkan alternatif produk",
    shipping: 0,
    copy: "Area belum memiliki agen koran cetak harian aktif.",
  },
  other: {
    status: "unavailable",
    agent: "Belum ada agen aktif",
    eta: "Hotline akan mencatat minat area baru",
    shipping: 0,
    copy: "Kota ini belum masuk jangkauan pengiriman koran cetak harian.",
  },
};

const frequencyMultiplier = {
  daily: 30,
  weekly: 4,
  once: 1,
};

const postalShippingRules = [
  { pattern: /^10|^11|^12/, label: "zona pusat", adjustment: -2000 },
  { pattern: /^13|^14/, label: "zona dekat", adjustment: 0 },
  { pattern: /^15|^16|^17/, label: "zona pinggir", adjustment: 3000 },
  { pattern: /^18|^19/, label: "zona luar", adjustment: 6000 },
];

const form = document.querySelector("#orderForm");
const city = document.querySelector("#city");
const email = document.querySelector("#email");
const quantity = document.querySelector("#quantity");
const frequency = document.querySelector("#frequency");
const postalCode = document.querySelector("#postalCode");
const startDate = document.querySelector("#startDate");
const deliveryWindow = document.querySelector("#deliveryWindow");
const issueDate = document.querySelector("#issueDate");
const paperDate = document.querySelector("#paperDate");
const skuPrice = document.querySelector("#skuPrice");
const skuPriceNote = document.querySelector("#skuPriceNote");
const summaryPanel = document.querySelector(".summary-panel");
const availabilityTitle = document.querySelector("#availabilityTitle");
const availabilityCopy = document.querySelector("#availabilityCopy");
const paperCostLabel = document.querySelector("#paperCostLabel");
const paperCost = document.querySelector("#paperCost");
const shippingCost = document.querySelector("#shippingCost");
const serviceFee = document.querySelector("#serviceFee");
const savingRow = document.querySelector("#savingRow");
const savingText = document.querySelector("#savingText");
const totalCost = document.querySelector("#totalCost");
const agentName = document.querySelector("#agentName");
const agentMeta = document.querySelector("#agentMeta");
const checkoutButton = document.querySelector("#checkoutButton");
const hotlineButton = document.querySelector("#hotlineButton");
const paymentPanel = document.querySelector("#paymentPanel");

function rupiah(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function getPostalShippingAdjustment() {
  const code = postalCode.value.trim();
  const match = postalShippingRules.find((postalRule) => postalRule.pattern.test(code));
  return match || { label: code.length >= 5 ? "zona standar" : "menunggu kode pos", adjustment: 0 };
}

function getAdjustedShipping(rule, copies, multiplier) {
  if (rule.status === "unavailable") return 0;
  const postalRule = getPostalShippingAdjustment();
  const volumeSurcharge = copies > 10 ? Math.ceil((copies - 10) / 10) * 5000 : 0;
  const recurringDiscount = multiplier > 1 ? 0.82 : 1;
  return Math.max(0, Math.round((rule.shipping + postalRule.adjustment + volumeSurcharge) * recurringDiscount));
}

function getUnitPrice() {
  if (frequency.value === "daily") return AUTORENEWAL_PRICE;
  if (frequency.value === "weekly") return WEEKLY_PRICE;
  return PAPER_PRICE;
}

function getSavingPercent(planTotal, rule, copies, multiplier) {
  if (frequency.value === "once" || rule.status === "unavailable") return 0;
  const baselinePaper = PAPER_PRICE * copies * multiplier;
  const postalRule = getPostalShippingAdjustment();
  const volumeSurcharge = copies > 10 ? Math.ceil((copies - 10) / 10) * 5000 : 0;
  const baselineShipping = Math.max(0, rule.shipping + postalRule.adjustment + volumeSurcharge) * multiplier;
  const baselineTotal = baselinePaper + baselineShipping + SERVICE_FEE;
  return Math.max(0, Math.round(((baselineTotal - planTotal) / baselineTotal) * 100));
}

function getIssueDateLabel(value, long = true) {
  if (!value) return "-";
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat("id-ID", {
    weekday: long ? "long" : undefined,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function getScenarioLabel(rule) {
  if (rule.status === "available") return "Skenario: agen tersedia";
  if (rule.status === "limited") return "Skenario: agen belum pasti";
  return "Skenario: agen tidak tersedia";
}

function updateEstimate() {
  const rule = areaRules[city.value];
  const copies = Math.max(1, Number(quantity.value) || 1);
  const multiplier = frequencyMultiplier[frequency.value];
  const unitPrice = getUnitPrice();
  const paperSubtotal = unitPrice * copies * multiplier;
  const shippingPerDelivery = getAdjustedShipping(rule, copies, multiplier);
  const shippingTotal = shippingPerDelivery * multiplier;
  const total = paperSubtotal + shippingTotal + SERVICE_FEE;
  const savingPercent = getSavingPercent(total, rule, copies, multiplier);
  const hasAgent = rule.status === "available";
  const isUnavailable = !hasAgent;
  const isLimited = rule.status === "limited";

  summaryPanel.classList.toggle("unavailable", isUnavailable);
  summaryPanel.classList.toggle("limited", isLimited);
  paymentPanel.hidden = true;

  availabilityTitle.textContent = isUnavailable
    ? isLimited
      ? "Agen perlu konfirmasi"
      : "Agen belum tersedia"
    : isLimited
      ? "Agen perlu konfirmasi"
      : "Agen tersedia";
  availabilityCopy.textContent = `${getScenarioLabel(rule)}. ${rule.copy}`;
  issueDate.textContent = `Edisi ${getIssueDateLabel(startDate.value)}`;
  paperDate.textContent = getIssueDateLabel(startDate.value, false);
  skuPrice.textContent = rupiah(unitPrice);
  skuPriceNote.textContent =
    frequency.value === "daily"
      ? "/ eksemplar autorenewal harian"
      : frequency.value === "weekly"
        ? "/ eksemplar paket mingguan"
        : "/ eksemplar sekali kirim";
  paperCostLabel.textContent =
    frequency.value === "daily"
      ? "Harga koran autorenewal"
      : frequency.value === "weekly"
        ? "Harga koran mingguan"
        : "Harga koran";
  paperCost.textContent = rupiah(paperSubtotal);
  shippingCost.textContent = isUnavailable
    ? "Belum tersedia"
    : `${rupiah(shippingTotal)} (${rupiah(shippingPerDelivery)}/kirim, ${getPostalShippingAdjustment().label})`;
  serviceFee.textContent = rupiah(SERVICE_FEE);
  savingRow.hidden = frequency.value === "once" || isUnavailable;
  savingText.textContent = savingPercent > 0 ? `${savingPercent}% lebih hemat` : "-";
  totalCost.textContent = isUnavailable ? "Hubungi hotline" : rupiah(total);
  agentName.textContent = rule.agent;
  agentMeta.textContent = rule.eta;

  const message = [
    "Halo Kompas, saya ingin memesan Koran Cetak Harian.",
    `Nama: ${document.querySelector("#customerName").value || "-"}`,
    `Email: ${email.value || "-"}`,
    `Kota: ${city.options[city.selectedIndex].text}`,
    `Kode pos: ${postalCode.value || "-"}`,
    `Jumlah: ${copies} eksemplar`,
    `Frekuensi: ${frequency.options[frequency.selectedIndex].text}`,
    `Tanggal koran / mulai kirim: ${getIssueDateLabel(startDate.value)}`,
    `Waktu terima: ${deliveryWindow.options[deliveryWindow.selectedIndex].text}`,
    isUnavailable ? "Mohon info produk alternatif." : `Estimasi total: ${rupiah(total)}`,
  ].join("\n");

  const waUrl = `https://api.whatsapp.com/send?phone=6281290050800&text=${encodeURIComponent(message)}`;
  checkoutButton.dataset.hotlineUrl = waUrl;
  hotlineButton.href = waUrl;
  hotlineButton.hidden = !hasAgent;
  checkoutButton.textContent = hasAgent ? "Lanjutkan pesanan" : "Hubungi Hotline untuk memastikan";
}

function setDefaultDate() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  startDate.value = tomorrow.toISOString().slice(0, 10);
}

setDefaultDate();
form.addEventListener("input", updateEstimate);
form.addEventListener("change", updateEstimate);
checkoutButton.addEventListener("click", () => {
  if (!form.reportValidity()) return;

  const rule = areaRules[city.value];
  if (rule.status === "available") {
    paymentPanel.hidden = false;
    checkoutButton.textContent = "Bayar sekarang";
    paymentPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return;
  }

  window.location.href = checkoutButton.dataset.hotlineUrl;
});
updateEstimate();
