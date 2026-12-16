import { hashPassword } from "../security/password";
import { getISTParts } from "../domain/time";
import type {
  AdminUserDoc,
  CategoryDoc,
  CouponDoc,
  CustomerDoc,
  DeliveryConfigurationDoc,
  DeliverySlotDoc,
  DeliveryZoneDoc,
  InventoryDoc,
  OrderDoc,
  OrderEventDoc,
  PaymentRecordDoc,
  ProductDoc,
  ProductVariantDoc,
  StaffUserDoc,
  StoreSettingsDoc,
  WhatsAppMessageLogDoc,
} from "../domain/types";
import {
  createOrderTrackingToken,
  hashTrackingToken,
} from "../security/tokens";

export interface SeedPayload {
  storeSettings: StoreSettingsDoc;
  deliveryConfig: DeliveryConfigurationDoc;
  deliveryZones: DeliveryZoneDoc[];
  deliverySlots: DeliverySlotDoc[];
  adminUsers: AdminUserDoc[];
  staffUsers: StaffUserDoc[];
  categories: CategoryDoc[];
  products: ProductDoc[];
  variants: ProductVariantDoc[];
  inventory: InventoryDoc[];
  coupons: CouponDoc[];
  customers: CustomerDoc[];
  orders: OrderDoc[];
  orderEvents: OrderEventDoc[];
  paymentRecords: PaymentRecordDoc[];
  whatsappLogs: WhatsAppMessageLogDoc[];
}

export function buildSeedData(options?: {
  ownerEmail?: string;
  ownerPassword?: string;
  staffEmail?: string;
  staffPassword?: string;
  includeSampleOrders?: boolean;
}): SeedPayload {
  const now = new Date();
  const nowIso = now.toISOString();
  const ist = getISTParts(now);

  const ownerEmail = options?.ownerEmail ?? process.env.SEED_OWNER_EMAIL ?? "owner@sogno.in";
  const ownerPassword =
    options?.ownerPassword ?? process.env.SEED_OWNER_PASSWORD ?? "SognoOwner!2026";
  const verifierEmail =
    options?.staffEmail ?? process.env.SEED_STAFF_EMAIL ?? "verifier@sogno.in";
  const verifierPassword =
    options?.staffPassword ?? process.env.SEED_STAFF_PASSWORD ?? "SognoVerify!2026";

  const futureDate = new Date(now.getTime() + 90 * 24 * 3600 * 1000).toISOString();
  const pastDate = new Date(now.getTime() - 24 * 3600 * 1000).toISOString();

  const storeSettings: StoreSettingsDoc = {
    _id: "store_default",
    key: "default",
    businessName: "Sogno",
    tagline: "Handcrafted Eggless Tiramisu Atelier",
    heroHeadline: "Velvety Italian Tiramisu, handcrafted pure-veg in Moradabad.",
    heroSubheadline:
      "Small-batch mascarpone, freshly pulled espresso, and Dutch cocoa — 100% eggless, pure vegetarian, chilled and delivered within 15 km of MDA Moradabad.",
    announcementText:
      "Free delivery on orders above ₹1,200 · Fresh batches prepared daily until 7:30 PM IST",
    city: "Moradabad",
    state: "Uttar Pradesh",
    storeAddress: "MDA Colony, Ram Ganga Vihar Phase 1, Moradabad, Uttar Pradesh 244001",
    storeLandmark: "Near MDA Moradabad Reference Point (Placeholder Address — Edit in Admin)",
    storeCoordinates: { lat: 28.864, lng: 78.758 },
    supportPhone: "+91 98765 00000",
    supportWhatsApp: "+919876500000",
    supportEmail: "hello@sogno.in",
    instagramUrl: "https://instagram.com/sogno.moradabad",
    logoUrl: "",
    brandColors: {
      primary: "#3D2418",
      cream: "#FAF6F0",
      espresso: "#2A1A12",
      gold: "#B68B4C",
    },
    gstEnabled: false,
    gstRatePercent: 5,
    gstPriceInclusive: true,
    gstin: "09XXXXX0000X1Z5 (Placeholder — Pending)",
    legalName: "Sogno Desserts Moradabad (Placeholder Legal Name)",
    fssaiNumber: "Pending Registration (Update in Admin Settings)",
    packagingFeePaise: 2000, // ₹20 chilled insulated packaging
    immediateOrderingEnabled: true,
    scheduledOrderingEnabled: true,
    pickupEnabled: true,
    deliveryEnabled: true,
    defaultPrepTimeMinutes: 35,
    sameDayCutoffTime: "19:30",
    cancellationWindowMinutes: 15,
    cancellationPolicySummary:
      "Unpaid orders expire automatically after 30 minutes. Paid orders may be cancelled with full refund prior to preparation starting; once chilled assembly begins, cancellations require admin review.",
    refundPolicySummary:
      "Approved manual refunds for verified UPI/bank orders are processed back to the original source account within 2–5 business days with a documented reference number.",
    pickupInstructions:
      "Show your Sogno order number at our MDA Moradabad kitchen pickup window (Ram Ganga Vihar Phase 1). Keep insulated if travelling over 20 minutes.",
    businessHours: [
      { day: 0, label: "Sunday", isOpen: true, openTime: "11:00", closeTime: "22:00" },
      { day: 1, label: "Monday", isOpen: true, openTime: "11:00", closeTime: "21:30" },
      { day: 2, label: "Tuesday", isOpen: true, openTime: "11:00", closeTime: "21:30" },
      { day: 3, label: "Wednesday", isOpen: true, openTime: "11:00", closeTime: "21:30" },
      { day: 4, label: "Thursday", isOpen: true, openTime: "11:00", closeTime: "21:30" },
      { day: 5, label: "Friday", isOpen: true, openTime: "11:00", closeTime: "22:00" },
      { day: 6, label: "Saturday", isOpen: true, openTime: "11:00", closeTime: "22:00" },
    ],
    holidayClosures: [],
    faqs: [
      {
        id: "faq_1",
        question: "Are all Sogno desserts truly 100% eggless and pure vegetarian?",
        answer:
          "Yes. Every Tiramisu jar, slice box, and celebration tray at Sogno is made in a dedicated eggless, pure-vegetarian kitchen with vegetarian savoiardi-style sponge, mascarpone cream, and zero alcohol.",
        sortOrder: 1,
        isActive: true,
      },
      {
        id: "faq_2",
        question: "How does manual UPI payment verification work?",
        answer:
          "After placing a prepaid order, you receive a dynamic UPI QR code and mobile deep link pre-filled with the exact amount and order reference. Pay via GPay, PhonePe, Paytm, or BHIM, then submit your UTR number (and optional screenshot). Our staff manually checks bank records and confirms your order — usually within a few minutes. Unpaid orders expire after 30 minutes.",
        sortOrder: 2,
        isActive: true,
      },
      {
        id: "faq_3",
        question: "Which areas of Moradabad do you deliver to?",
        answer:
          "We deliver up to 15 km from our MDA Moradabad reference location, covering Ram Ganga Vihar, Civil Lines, MDA Colony, Kanth Road, Majhola, Buddhi Vihar, Line Par, Delhi Road, and neighbouring PIN codes. If you are outside 15 km, self-pickup from our kitchen is available.",
        sortOrder: 3,
        isActive: true,
      },
      {
        id: "faq_4",
        question: "How should I store my Tiramisu?",
        answer:
          "Always refrigerate at 2–5°C immediately upon receiving. Our desserts are best enjoyed chilled within 48 hours for peak espresso aroma and silky mascarpone texture. Do not freeze.",
        sortOrder: 4,
        isActive: true,
      },
      {
        id: "faq_5",
        question: "Can I order a custom tray for a birthday or celebration?",
        answer:
          "Yes! Our Celebration Trays serve 6–12 guests and can include a complimentary cocoa message card and gold garnish. Pre-order 24 hours in advance or message us on WhatsApp for bulk Moradabad events.",
        sortOrder: 5,
        isActive: true,
      },
    ],
    banners: [
      {
        id: "ban_1",
        title: "First Order Treat",
        subtitle: "Flat ₹75 off on orders above ₹599 with code SOGNO75",
        ctaLabel: "Apply on Menu",
        ctaHref: "/menu",
        badge: "Offer",
        isActive: true,
      },
      {
        id: "ban_2",
        title: "Celebration Trays",
        subtitle: "Eggless family trays serving 6–12 · Add a custom gift note at checkout",
        ctaLabel: "Shop Trays",
        ctaHref: "/menu?category=celebration-trays",
        badge: "Pre-order",
        isActive: true,
      },
    ],
    policies: [
      {
        slug: "privacy",
        title: "Privacy Policy",
        summary: "How Sogno handles guest checkout details, phone numbers, and payment proof uploads.",
        content:
          "Sogno collects only the name, mobile number, delivery address, and optional email needed to fulfil your order and send transactional WhatsApp updates after your explicit consent.\n\nPayment proof screenshots and UTR numbers are stored privately with restricted staff access and served solely through short-lived signed links. We never sell or share customer phone numbers with third parties.\n\nGuest addresses are retained strictly for order records and fulfillment support. Saved reusable addresses will only be enabled after phone/WhatsApp OTP verification is introduced.",
        updatedAt: nowIso,
      },
      {
        slug: "terms",
        title: "Terms & Conditions",
        summary: "Ordering terms, manual payment verification rules, and Moradabad delivery scope.",
        content:
          "All prices on Sogno are displayed in Indian Rupees (INR). Totals, delivery fees, packaging charges, discounts, and applicable taxes are computed authoritatively on our server at checkout.\n\nScanning a UPI QR code does not constitute payment confirmation. Prepaid orders remain awaiting payment until store staff manually verify receipt in our bank/UPI records. Orders not verified within the configured deadline (default 30 minutes) may expire and release reserved stock.\n\nBusiness legal name, GSTIN, and FSSAI details shown on this storefront are configurable placeholders during initial setup and will be updated prior to commercial rollout.",
        updatedAt: nowIso,
      },
      {
        slug: "cancellation",
        title: "Cancellation & Refund Policy",
        summary: "Clear rules for unpaid expiry, pre-prep cancellations, and manual refunds.",
        content:
          "Unpaid UPI/bank-transfer orders expire automatically after 30 minutes with no charge.\n\nOnce payment is verified and your order is Confirmed, you may request cancellation prior to kitchen preparation starting (default within 15 minutes of confirmation, or before status moves to Preparing).\n\nBecause fresh eggless Tiramisu is perishable and prepared to order, cancellations requested after preparation starts require admin review. Approved refunds for UPI/bank orders are recorded with an immutable audit entry and transferred back manually within 2–5 business days.",
        updatedAt: nowIso,
      },
      {
        slug: "allergens",
        title: "Food, Dietary & Allergen Information",
        summary: "100% eggless, pure vegetarian, alcohol-free kitchen disclosure.",
        content:
          "All Sogno desserts are 100% eggless, pure vegetarian, and alcohol-free. We do not use gelatin, rennet, or egg substitutes containing animal derivatives.\n\nCommon allergens handled in our kitchen include Dairy (mascarpone, cream, milk, butter), Gluten/Wheat (sponge/biscuits), Tree Nuts (pistachio, hazelnut), and Soy (chocolate lecithin). Please check individual product allergen badges and leave item-level notes if you have mild preferences — severe nut allergy guests should contact us on WhatsApp before ordering.\n\nStorage: Refrigerate at 2–5°C immediately. Consume within 48 hours.",
        updatedAt: nowIso,
      },
      {
        slug: "about",
        title: "About Sogno & Contact",
        summary: "Our Moradabad dessert atelier and direct WhatsApp support.",
        content:
          "Born from a simple love for authentic Italian coffee desserts tailored for Indian vegetarian homes, Sogno crafts velvety eggless Tiramisu in small daily batches right here in MDA Moradabad.\n\nEvery jar is whisked with real mascarpone, steeped with freshly pulled Arabica espresso, and finished with unsweetened Dutch cocoa just before chilled dispatch.\n\nReach us on WhatsApp for event trays, delivery guidance, or payment verification help during operating hours.",
        updatedAt: nowIso,
      },
    ],
    whatsappEnabled: true,
    whatsappTemplateOverrides: {},
    paymentSettings: {
      upiEnabled: true,
      upiId: "sogno.moradabad@upi",
      upiPayeeName: "Sogno Desserts Moradabad",
      dynamicUpiQrEnabled: true,
      staticQrImageUrl: "",
      upiInstructions:
        "Open any UPI app (GPay, PhonePe, Paytm, BHIM), scan the QR or tap 'Pay via UPI app'. After payment succeeds, enter your 12-digit UTR/reference number below and tap 'I have paid'. Your order confirms once our team manually verifies receipt.",
      bankTransferEnabled: false,
      bankAccountName: "Sogno Desserts Moradabad",
      bankName: "State Bank of India (Placeholder)",
      bankAccountNumber: "000000000000",
      bankIfsc: "SBIN0000000",
      bankBranch: "Civil Lines, Moradabad",
      bankInstructions:
        "Transfer the exact order total via IMPS/NEFT and submit your bank reference number for manual verification.",
      codEnabled: true,
      codInstructions:
        "Pay exact cash upon delivery or pickup. Available on eligible Moradabad orders up to ₹1,500.",
      codMinOrderPaise: 29900,
      codMaxOrderPaise: 150000,
      codAllowedForPickup: true,
      codAutoConfirm: true,
      codExcludedProductIds: [],
      codExcludedCategoryIds: ["cat_trays"],
      codAllowedZoneCodes: [],
      codBlockedSlotIds: [],
      codBlockedPhones: [],
      paymentDeadlineMinutes: 30,
      proofReviewGraceMinutes: 30,
      paymentReminderBeforeMinutes: 10,
      acceptedProofMimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
      maxProofSizeBytes: 5 * 1024 * 1024,
      utrFormatHint: "Enter the 12-digit UPI UTR / Bank reference number (8–24 alphanumeric chars).",
      utrRegex: "^[A-Z0-9-]{8,24}$",
      requireProofScreenshot: false,
    },
    updatedAt: nowIso,
  };

  const deliveryConfig: DeliveryConfigurationDoc = {
    _id: "delivery_default",
    key: "default",
    centerName: "MDA Moradabad Reference Point",
    centerAddress: "MDA Colony, Ram Ganga Vihar Phase 1, Moradabad, UP 244001",
    centerCoordinates: { lat: 28.864, lng: 78.758 },
    maxRadiusKm: 15,
    roadDistanceMultiplier: 1.15,
    feeMode: "distance_band",
    fixedFeePaise: 6000,
    perKmFeePaise: 1000,
    perKmBaseFeePaise: 2500,
    bands: [
      { id: "band_0_3", label: "0–3 km", minKm: 0, maxKm: 3, feePaise: 4000, minOrderPaise: 29900 },
      { id: "band_3_7", label: "3–7 km", minKm: 3.01, maxKm: 7, feePaise: 6000, minOrderPaise: 34900 },
      { id: "band_7_12", label: "7–12 km", minKm: 7.01, maxKm: 12, feePaise: 9000, minOrderPaise: 49900 },
      { id: "band_12_15", label: "12–15 km", minKm: 12.01, maxKm: 15, feePaise: 12000, minOrderPaise: 69900 },
    ],
    minOrderPaise: 29900,
    freeDeliveryThresholdPaise: 120000,
    peakSurchargeEnabled: false,
    peakSurchargePaise: 2500,
    peakSurchargeLabel: "Peak evening chilled transit",
    fallbackRequiresZoneMatch: true,
    updatedAt: nowIso,
  };

  const deliveryZones: DeliveryZoneDoc[] = [
    {
      _id: "zone_mda",
      code: "MBD-MDA",
      name: "MDA Colony & Ram Ganga Vihar",
      pins: ["244001"],
      localities: ["MDA Colony", "Ram Ganga Vihar", "Deen Dayal Nagar", "Aashiyana"],
      estimatedDistanceKm: 1.8,
      feeOverridePaise: null,
      minOrderOverridePaise: null,
      codAllowed: true,
      isBlocked: false,
      isActive: true,
      updatedAt: nowIso,
    },
    {
      _id: "zone_civil",
      code: "MBD-CIV",
      name: "Civil Lines & Kanth Road",
      pins: ["244001", "244102"],
      localities: ["Civil Lines", "Kanth Road", "Naveen Nagar", "Harthala", "Moradabad Club"],
      estimatedDistanceKm: 4.5,
      feeOverridePaise: null,
      minOrderOverridePaise: null,
      codAllowed: true,
      isBlocked: false,
      isActive: true,
      updatedAt: nowIso,
    },
    {
      _id: "zone_majhola",
      code: "MBD-MAJ",
      name: "Majhola, Buddhi Vihar & Delhi Road",
      pins: ["244002", "244103"],
      localities: ["Majhola", "Buddhi Vihar", "Delhi Road", "Transport Nagar", "Line Par"],
      estimatedDistanceKm: 8.6,
      feeOverridePaise: null,
      minOrderOverridePaise: null,
      codAllowed: true,
      isBlocked: false,
      isActive: true,
      updatedAt: nowIso,
    },
    {
      _id: "zone_outer",
      code: "MBD-OUT",
      name: "Pakbara & Outer Moradabad",
      pins: ["244102", "244104"],
      localities: ["Pakbara", "TMU Road", "Rampur Road Outer", "Kundarki Border"],
      estimatedDistanceKm: 13.4,
      feeOverridePaise: null,
      minOrderOverridePaise: 69900,
      codAllowed: false,
      isBlocked: false,
      isActive: true,
      updatedAt: nowIso,
    },
  ];

  const deliverySlots: DeliverySlotDoc[] = [
    {
      _id: "slot_12_14",
      code: "MIDDAY",
      label: "12:00 PM – 2:00 PM",
      startTime: "12:00",
      endTime: "14:00",
      fulfillmentType: "both",
      maxOrders: 10,
      leadTimeMinutes: 45,
      codAllowed: true,
      blackoutDates: [],
      bookedByDate: {},
      sortOrder: 1,
      isActive: true,
      updatedAt: nowIso,
    },
    {
      _id: "slot_14_16",
      code: "AFTERNOON",
      label: "2:00 PM – 4:00 PM",
      startTime: "14:00",
      endTime: "16:00",
      fulfillmentType: "both",
      maxOrders: 10,
      leadTimeMinutes: 45,
      codAllowed: true,
      blackoutDates: [],
      bookedByDate: {},
      sortOrder: 2,
      isActive: true,
      updatedAt: nowIso,
    },
    {
      _id: "slot_16_18",
      code: "HIGH_TEA",
      label: "4:00 PM – 6:00 PM",
      startTime: "16:00",
      endTime: "18:00",
      fulfillmentType: "both",
      maxOrders: 12,
      leadTimeMinutes: 45,
      codAllowed: true,
      blackoutDates: [],
      bookedByDate: {},
      sortOrder: 3,
      isActive: true,
      updatedAt: nowIso,
    },
    {
      _id: "slot_18_20",
      code: "EVENING",
      label: "6:00 PM – 8:00 PM",
      startTime: "18:00",
      endTime: "20:00",
      fulfillmentType: "both",
      maxOrders: 14,
      leadTimeMinutes: 45,
      codAllowed: true,
      blackoutDates: [],
      bookedByDate: {},
      sortOrder: 4,
      isActive: true,
      updatedAt: nowIso,
    },
    {
      _id: "slot_20_22",
      code: "DINNER",
      label: "8:00 PM – 10:00 PM",
      startTime: "20:00",
      endTime: "22:00",
      fulfillmentType: "both",
      maxOrders: 12,
      leadTimeMinutes: 45,
      codAllowed: true,
      blackoutDates: [],
      bookedByDate: {},
      sortOrder: 5,
      isActive: true,
      updatedAt: nowIso,
    },
  ];

  const adminUsers: AdminUserDoc[] = [
    {
      _id: "adm_owner",
      name: "Sogno Owner",
      email: ownerEmail.toLowerCase(),
      phone: "+919876500000",
      role: "owner",
      passwordHash: hashPassword(ownerPassword),
      isActive: true,
      sessionVersion: 1,
      totpEnabled: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const staffUsers: StaffUserDoc[] = [
    {
      _id: "stf_verifier",
      name: "Priya (Payment Verifier)",
      email: verifierEmail.toLowerCase(),
      phone: "+919876500011",
      role: "payment_verifier",
      passwordHash: hashPassword(verifierPassword),
      isActive: true,
      sessionVersion: 1,
      totpEnabled: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      _id: "stf_kitchen",
      name: "Arjun (Kitchen Chef)",
      email: "kitchen@sogno.in",
      phone: "+919876500012",
      role: "kitchen_staff",
      passwordHash: hashPassword("SognoKitchen!2026"),
      isActive: true,
      sessionVersion: 1,
      totpEnabled: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      _id: "stf_dispatch",
      name: "Rohan (Dispatch Lead)",
      email: "dispatch@sogno.in",
      phone: "+919876500013",
      role: "dispatcher",
      passwordHash: hashPassword("SognoDispatch!2026"),
      isActive: true,
      sessionVersion: 1,
      totpEnabled: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const categories: CategoryDoc[] = [
    {
      _id: "cat_classic",
      name: "Signature Jars",
      slug: "signature-jars",
      description: "Individual glass jars and duo boxes whisked fresh daily.",
      imageUrl: "/images/products/classic-tiramisu.jpg",
      status: "active",
      sortOrder: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      _id: "cat_artisan",
      name: "Artisan Infusions",
      slug: "artisan-infusions",
      description: "Chef-crafted Indian-Italian flavours with roasted nuts & seasonal fruit.",
      imageUrl: "/images/products/pistachio-rose-tiramisu.jpg",
      status: "active",
      sortOrder: 2,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      _id: "cat_trays",
      name: "Celebration Trays",
      slug: "celebration-trays",
      description: "Generous eggless Tiramisu trays for Moradabad family dinners & gifting.",
      imageUrl: "/images/products/party-tiramisu-tray.jpg",
      status: "active",
      sortOrder: 3,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const products: ProductDoc[] = [
    {
      _id: "prod_classic",
      categoryId: "cat_classic",
      name: "Classic Espresso Tiramisu",
      slug: "classic-espresso-tiramisu",
      shortDescription: "Silky mascarpone, freshly pulled Arabica espresso & Dutch cocoa.",
      description:
        "Our signature eggless tribute to Treviso. Delicate vegetarian savoiardi-style sponge steeped in single-origin Arabica espresso, layered between cloud-like mascarpone cream and generously dusted with unsweetened Dutch-processed cocoa just before chilled dispatch.",
      basePricePaise: 34900,
      images: ["/images/products/classic-tiramisu.jpg", "/images/products/hero-tiramisu.jpg"],
      isEggless: true,
      isPureVeg: true,
      dietaryTags: ["Eggless", "Pure Vegetarian", "Alcohol-Free"],
      allergens: ["Dairy", "Gluten (Wheat)"],
      ingredients:
        "Mascarpone cheese, fresh cream, Arabica espresso, vegetarian sponge (wheat flour, sugar, milk), Dutch-processed cocoa powder, Madagascar vanilla extract.",
      servingSize: "200g jar (serves 1–2)",
      storageInstructions: "Keep refrigerated at 2–5°C immediately upon delivery.",
      consumptionInstructions: "Best enjoyed chilled straight from the jar within 48 hours.",
      prepTimeMinutes: 30,
      status: "available",
      isFeatured: true,
      isBestseller: true,
      addOns: [
        { id: "add_cocoa_pack", name: "Extra Dutch Cocoa Sachet", pricePaise: 3000, isAvailable: true },
        { id: "add_espresso_shot", name: "Side Espresso Pour-Over Shot", pricePaise: 4500, isAvailable: true },
        { id: "add_gift_ribbon", name: "Gold Ribbon & Handwritten Card", pricePaise: 5000, isAvailable: true },
      ],
      sortOrder: 1,
      codAllowed: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      _id: "prod_biscoff",
      categoryId: "cat_classic",
      name: "Biscoff Caramel Tiramisu",
      slug: "biscoff-caramel-tiramisu",
      shortDescription: "Warm spiced caramelized biscuit cream meets velvety coffee mascarpone.",
      description:
        "A Moradabad crowd favourite. Layered with whipped mascarpone, a balanced espresso-vanilla soak, silky caramelized biscuit butter drizzle, and crisp spiced biscuit crumble on top.",
      basePricePaise: 39900,
      images: ["/images/products/biscoff-tiramisu.jpg"],
      isEggless: true,
      isPureVeg: true,
      dietaryTags: ["Eggless", "Pure Vegetarian", "Bestseller"],
      allergens: ["Dairy", "Gluten (Wheat)", "Soy"],
      ingredients:
        "Mascarpone cheese, dairy cream, caramelized biscuit spread & crumbs, Arabica coffee soak, vegetarian sponge, brown sugar, vanilla.",
      servingSize: "210g jar (serves 1–2)",
      storageInstructions: "Refrigerate at 2–5°C. Avoid leaving outside for over 30 minutes.",
      consumptionInstructions: "Enjoy chilled for a crisp biscuit contrast. Best within 48 hours.",
      prepTimeMinutes: 35,
      status: "available",
      isFeatured: true,
      isBestseller: true,
      addOns: [
        { id: "add_biscoff_crumble", name: "Extra Biscoff Crumble", pricePaise: 4500, isAvailable: true },
        { id: "add_gift_ribbon", name: "Gold Ribbon & Handwritten Card", pricePaise: 5000, isAvailable: true },
      ],
      sortOrder: 2,
      codAllowed: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      _id: "prod_dark_choc",
      categoryId: "cat_classic",
      name: "Belgian Dark Chocolate Tiramisu",
      slug: "belgian-dark-chocolate-tiramisu",
      shortDescription: "55% couverture ganache folded with mocha mascarpone & cocoa curls.",
      description:
        "Deep, bittersweet indulgence. Rich Belgian 55% dark chocolate ganache layered with light mocha mascarpone cream, espresso-brushed sponge, and hand-shaved chocolate curls.",
      basePricePaise: 41900,
      images: ["/images/products/dark-chocolate-tiramisu.jpg"],
      isEggless: true,
      isPureVeg: true,
      dietaryTags: ["Eggless", "Pure Vegetarian", "Alcohol-Free"],
      allergens: ["Dairy", "Gluten (Wheat)", "Soy"],
      ingredients:
        "55% Belgian dark couverture chocolate, mascarpone, whipping cream, roasted espresso, vegetarian sponge, cocoa butter curls.",
      servingSize: "220g jar (serves 1–2)",
      storageInstructions: "Store refrigerated at 2–5°C.",
      consumptionInstructions: "Let sit 5 minutes out of the fridge for a truffle-like melt.",
      prepTimeMinutes: 35,
      status: "available",
      isFeatured: true,
      isBestseller: true,
      addOns: [
        { id: "add_choc_shavings", name: "Extra Dark Chocolate Shavings", pricePaise: 4000, isAvailable: true },
        { id: "add_gift_ribbon", name: "Gold Ribbon & Handwritten Card", pricePaise: 5000, isAvailable: true },
      ],
      sortOrder: 3,
      codAllowed: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      _id: "prod_hazelnut",
      categoryId: "cat_artisan",
      name: "Roasted Hazelnut Praline Tiramisu",
      slug: "roasted-hazelnut-praline-tiramisu",
      shortDescription: "Toasted Piedmont-style hazelnut swirl layered over espresso cream.",
      description:
        "Silky chocolate-hazelnut gianduja ribboned through airy mascarpone mousse and espresso-kissed sponge, finished with golden toasted chopped hazelnuts for an unforgettable crunch.",
      basePricePaise: 43900,
      images: ["/images/products/hazelnut-tiramisu.jpg"],
      isEggless: true,
      isPureVeg: true,
      dietaryTags: ["Eggless", "Pure Vegetarian", "Contains Nuts"],
      allergens: ["Dairy", "Gluten (Wheat)", "Tree Nuts (Hazelnut)", "Soy"],
      ingredients:
        "Mascarpone, dairy cream, chocolate-hazelnut paste, roasted hazelnuts, espresso soak, vegetarian sponge, cocoa.",
      servingSize: "220g jar (serves 1–2)",
      storageInstructions: "Refrigerate at 2–5°C.",
      consumptionInstructions: "Best consumed chilled within 48 hours.",
      prepTimeMinutes: 40,
      status: "available",
      isFeatured: false,
      isBestseller: true,
      addOns: [
        { id: "add_hazelnut_top", name: "Extra Toasted Hazelnuts", pricePaise: 5500, isAvailable: true },
      ],
      sortOrder: 4,
      codAllowed: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      _id: "prod_pistachio",
      categoryId: "cat_artisan",
      name: "Pistachio & Rose Tiramisu",
      slug: "pistachio-rose-tiramisu",
      shortDescription: "Slow-ground pistachio mascarpone with a whisper of Damascus rose.",
      description:
        "Crafted for festive evenings. Pure roasted green pistachio paste folded into light mascarpone cream, milk-cardamom-vanilla soaked sponge, topped with crushed Iranian pistachios and delicate dried rose petals. Caffeine-free!",
      basePricePaise: 46900,
      images: ["/images/products/pistachio-rose-tiramisu.jpg"],
      isEggless: true,
      isPureVeg: true,
      dietaryTags: ["Eggless", "Pure Vegetarian", "Caffeine-Free", "Contains Nuts"],
      allergens: ["Dairy", "Gluten (Wheat)", "Tree Nuts (Pistachio)"],
      ingredients:
        "Mascarpone, pure roasted pistachio paste, cream, cardamom-infused milk soak, vegetarian sponge, dried edible rose petals.",
      servingSize: "210g jar (serves 1–2)",
      storageInstructions: "Keep chilled at 2–5°C.",
      consumptionInstructions: "Enjoy within 36–48 hours while chilled.",
      prepTimeMinutes: 45,
      status: "available",
      isFeatured: true,
      isBestseller: false,
      addOns: [
        { id: "add_pistachio_crunch", name: "Extra Roasted Pistachio Crumb", pricePaise: 6000, isAvailable: true },
        { id: "add_gift_ribbon", name: "Gold Ribbon & Handwritten Card", pricePaise: 5000, isAvailable: true },
      ],
      sortOrder: 5,
      codAllowed: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      _id: "prod_mango",
      categoryId: "cat_artisan",
      name: "Alphonso Mango Mascarpone",
      slug: "alphonso-mango-mascarpone",
      shortDescription: "Seasonal Ratnagiri mango compote layered with vanilla mascarpone.",
      description:
        "Our bright, caffeine-free seasonal creation. Lush saffron-kissed Alphonso mango compote layered delicately with sweet mascarpone and soft vanilla sponge.",
      basePricePaise: 38900,
      images: ["/images/products/mango-tiramisu.jpg"],
      isEggless: true,
      isPureVeg: true,
      dietaryTags: ["Eggless", "Pure Vegetarian", "Caffeine-Free", "Seasonal"],
      allergens: ["Dairy", "Gluten (Wheat)"],
      ingredients:
        "Alphonso mango pulp, saffron strands, mascarpone cheese, fresh cream, vanilla milk soak, vegetarian sponge.",
      servingSize: "200g jar (serves 1–2)",
      storageInstructions: "Refrigerate at 2–5°C.",
      consumptionInstructions: "Consume chilled within 36 hours.",
      prepTimeMinutes: 35,
      status: "out_of_stock",
      availableFrom: new Date(now.getTime() + 2 * 24 * 3600 * 1000).toISOString(),
      isFeatured: false,
      isBestseller: false,
      addOns: [],
      sortOrder: 6,
      codAllowed: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      _id: "prod_tray_classic",
      categoryId: "cat_trays",
      name: "Classic Celebration Tray",
      slug: "classic-celebration-tray",
      shortDescription: "Whole eggless family tray dusted with cocoa & gold sugar accents.",
      description:
        "Designed to be the centrepiece of your dinner table. Two generous layers of espresso-soaked vegetarian sponge and velvety mascarpone cream in a chilled keepsake celebration tray. Prepaid orders only (excluded from COD).",
      basePricePaise: 149900,
      images: ["/images/products/party-tiramisu-tray.jpg", "/images/products/hero-tiramisu.jpg"],
      isEggless: true,
      isPureVeg: true,
      dietaryTags: ["Eggless", "Pure Vegetarian", "Alcohol-Free", "Pre-Order"],
      allergens: ["Dairy", "Gluten (Wheat)"],
      ingredients:
        "Mascarpone cheese, dairy cream, single-origin Arabica espresso, vegetarian savoiardi-style sponge, Dutch cocoa, edible gold sugar pearls.",
      servingSize: "1 kg tray (serves 6–8)",
      storageInstructions: "Keep refrigerated flat at 2–5°C.",
      consumptionInstructions: "Slice with a warm dry knife. Best within 48 hours.",
      prepTimeMinutes: 120,
      status: "pre_order",
      isFeatured: true,
      isBestseller: false,
      addOns: [
        { id: "add_server", name: "Brushed Gold Dessert Server", pricePaise: 18000, isAvailable: true },
        { id: "add_cake_topper", name: "Minimal Acrylic Celebration Topper", pricePaise: 9000, isAvailable: true },
        { id: "add_gift_ribbon", name: "Gold Ribbon & Handwritten Card", pricePaise: 5000, isAvailable: true },
      ],
      sortOrder: 7,
      codAllowed: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const variants: ProductVariantDoc[] = [
    { _id: "var_classic_s", productId: "prod_classic", sku: "SOG-CLS-200", name: "Single Jar (200g)", servingSize: "Serves 1–2", pricePaise: 34900, compareAtPricePaise: 39900, stockScope: "daily", defaultDailyStock: 24, isDefault: true, isAvailable: true, sortOrder: 1, createdAt: nowIso, updatedAt: nowIso },
    { _id: "var_classic_duo", productId: "prod_classic", sku: "SOG-CLS-400", name: "Duo Box (2 × 200g)", servingSize: "Serves 2–4", pricePaise: 65900, compareAtPricePaise: 69800, stockScope: "daily", defaultDailyStock: 12, isDefault: false, isAvailable: true, sortOrder: 2, createdAt: nowIso, updatedAt: nowIso },

    { _id: "var_biscoff_s", productId: "prod_biscoff", sku: "SOG-BIS-210", name: "Single Jar (210g)", servingSize: "Serves 1–2", pricePaise: 39900, stockScope: "daily", defaultDailyStock: 20, isDefault: true, isAvailable: true, sortOrder: 1, createdAt: nowIso, updatedAt: nowIso },
    { _id: "var_biscoff_duo", productId: "prod_biscoff", sku: "SOG-BIS-420", name: "Duo Box (2 × 210g)", servingSize: "Serves 2–4", pricePaise: 75900, stockScope: "daily", defaultDailyStock: 10, isDefault: false, isAvailable: true, sortOrder: 2, createdAt: nowIso, updatedAt: nowIso },

    { _id: "var_dark_s", productId: "prod_dark_choc", sku: "SOG-DRK-220", name: "Single Jar (220g)", servingSize: "Serves 1–2", pricePaise: 41900, stockScope: "daily", defaultDailyStock: 18, isDefault: true, isAvailable: true, sortOrder: 1, createdAt: nowIso, updatedAt: nowIso },
    { _id: "var_dark_duo", productId: "prod_dark_choc", sku: "SOG-DRK-440", name: "Duo Box (2 × 220g)", servingSize: "Serves 2–4", pricePaise: 79900, stockScope: "daily", defaultDailyStock: 8, isDefault: false, isAvailable: true, sortOrder: 2, createdAt: nowIso, updatedAt: nowIso },

    { _id: "var_hazel_s", productId: "prod_hazelnut", sku: "SOG-HAZ-220", name: "Single Jar (220g)", servingSize: "Serves 1–2", pricePaise: 43900, stockScope: "daily", defaultDailyStock: 12, isDefault: true, isAvailable: true, sortOrder: 1, createdAt: nowIso, updatedAt: nowIso },

    { _id: "var_pista_s", productId: "prod_pistachio", sku: "SOG-PST-210", name: "Single Jar (210g)", servingSize: "Serves 1–2", pricePaise: 46900, stockScope: "daily", defaultDailyStock: 10, isDefault: true, isAvailable: true, sortOrder: 1, createdAt: nowIso, updatedAt: nowIso },
    { _id: "var_pista_duo", productId: "prod_pistachio", sku: "SOG-PST-420", name: "Gift Duo (2 × 210g)", servingSize: "Serves 2–4", pricePaise: 89900, stockScope: "daily", defaultDailyStock: 6, isDefault: false, isAvailable: true, sortOrder: 2, createdAt: nowIso, updatedAt: nowIso },

    { _id: "var_mango_s", productId: "prod_mango", sku: "SOG-MNG-200", name: "Single Jar (200g)", servingSize: "Serves 1–2", pricePaise: 38900, stockScope: "daily", defaultDailyStock: 0, isDefault: true, isAvailable: true, sortOrder: 1, createdAt: nowIso, updatedAt: nowIso },

    { _id: "var_tray_1kg", productId: "prod_tray_classic", sku: "SOG-TRY-1KG", name: "Family Tray (1 kg)", servingSize: "Serves 6–8", pricePaise: 149900, compareAtPricePaise: 169900, stockScope: "daily", defaultDailyStock: 5, isDefault: true, isAvailable: true, sortOrder: 1, createdAt: nowIso, updatedAt: nowIso },
    { _id: "var_tray_15kg", productId: "prod_tray_classic", sku: "SOG-TRY-15KG", name: "Grand Party Tray (1.5 kg)", servingSize: "Serves 10–12", pricePaise: 214900, stockScope: "daily", defaultDailyStock: 3, isDefault: false, isAvailable: true, sortOrder: 2, createdAt: nowIso, updatedAt: nowIso },
  ];

  const inventory: InventoryDoc[] = variants.map((v) => ({
    _id: `inv_${v._id}_${ist.dateKey}`,
    key: `${v.productId}:${v._id}:daily:${ist.dateKey}:all`,
    productId: v.productId,
    variantId: v._id,
    scope: v.stockScope,
    dateKey: ist.dateKey,
    slotId: "all",
    totalCapacity: v.defaultDailyStock,
    reservedCount: 0,
    committedCount: 0,
    lowStockThreshold: v.stockScope === "daily" ? 4 : 0,
    updatedAt: nowIso,
  }));

  const coupons: CouponDoc[] = [
    {
      _id: "cpn_welcome",
      code: "SOGNO75",
      title: "Flat ₹75 Off First Order",
      description: "Save ₹75 on orders above ₹599 across all Moradabad delivery zones.",
      discountType: "fixed",
      discountValue: 7500,
      minCartPaise: 59900,
      maxDiscountPaise: null,
      usageLimit: 500,
      usedCount: 0,
      perCustomerLimit: 1,
      validFrom: pastDate,
      validUntil: futureDate,
      validZoneCodes: [],
      validProductIds: [],
      validCategoryIds: [],
      excludedProductIds: [],
      isPublicBanner: true,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      _id: "cpn_sweet10",
      code: "SWEET10",
      title: "10% Off Up to ₹150",
      description: "Enjoy 10% off your Tiramisu box on orders ₹800 and above.",
      discountType: "percentage",
      discountValue: 10,
      minCartPaise: 80000,
      maxDiscountPaise: 15000,
      usageLimit: 300,
      usedCount: 0,
      perCustomerLimit: 2,
      validFrom: pastDate,
      validUntil: futureDate,
      validZoneCodes: [],
      validProductIds: [],
      validCategoryIds: [],
      excludedProductIds: [],
      isPublicBanner: true,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const customers: CustomerDoc[] = [];
  const orders: OrderDoc[] = [];
  const orderEvents: OrderEventDoc[] = [];
  const paymentRecords: PaymentRecordDoc[] = [];
  const whatsappLogs: WhatsAppMessageLogDoc[] = [];

  if (options?.includeSampleOrders) {
    const samplePhone = "+919897012345";
    const sampleOrderNum = `SOG-${ist.compactDate}-DEMO`;
    const demoToken = createOrderTrackingToken(sampleOrderNum, samplePhone);
    const created20mAgo = new Date(now.getTime() - 20 * 60 * 1000).toISOString();
    const expiresIn25m = new Date(now.getTime() + 25 * 60 * 1000).toISOString();

    customers.push({
      _id: "cust_demo1",
      normalizedPhone: samplePhone,
      name: "Ananya Verma",
      whatsappTransactionalConsent: true,
      marketingConsent: false,
      consentUpdatedAt: created20mAgo,
      totalOrders: 1,
      completedOrders: 0,
      totalSpentPaise: 0,
      lastOrderAt: created20mAgo,
      isCodBlocked: false,
      createdAt: created20mAgo,
      updatedAt: created20mAgo,
    });

    orders.push({
      _id: "ord_demo1",
      orderNumber: sampleOrderNum,
      customerId: "cust_demo1",
      customerSnapshot: {
        name: "Ananya Verma",
        phone: samplePhone,
        whatsappTransactionalConsent: true,
        marketingConsent: false,
      },
      fulfillmentType: "delivery",
      addressSnapshot: {
        line1: "B-42, Ram Ganga Vihar Phase 2",
        landmark: "Near Wave Mall turn",
        locality: "Ram Ganga Vihar",
        pinCode: "244001",
        city: "Moradabad",
        instructions: "Call once at the gate.",
        coordinates: { lat: 28.867, lng: 78.752 },
      },
      pickupStoreSnapshot: null,
      deliveryCalcSnapshot: {
        method: "coordinates",
        distanceKm: 1.9,
        straightLineKm: 1.65,
        zoneCode: "MBD-MDA",
        zoneName: "MDA Colony & Ram Ganga Vihar",
        bandLabel: "0–3 km",
        freeDeliveryApplied: false,
        peakSurchargeApplied: false,
        baseDeliveryFeePaise: 4000,
        peakSurchargePaise: 0,
        finalDeliveryFeePaise: 4000,
        estimatedMinutes: 50,
      },
      slotSnapshot: {
        mode: "immediate",
        dateKey: ist.dateKey,
        label: "Immediate delivery (~50 mins)",
      },
      itemsSnapshot: [
        {
          productId: "prod_classic",
          variantId: "var_classic_s",
          sku: "SOG-CLS-200",
          name: "Classic Espresso Tiramisu",
          variantName: "Single Jar (200g)",
          servingSize: "Serves 1–2",
          imageUrl: "/images/products/classic-tiramisu.jpg",
          isEggless: true,
          isPureVeg: true,
          unitPricePaise: 34900,
          addOns: [],
          addOnUnitTotalPaise: 0,
          quantity: 1,
          lineTotalPaise: 34900,
          prepTimeMinutes: 30,
          stockScope: "daily",
        },
        {
          productId: "prod_biscoff",
          variantId: "var_biscoff_s",
          sku: "SOG-BIS-210",
          name: "Biscoff Caramel Tiramisu",
          variantName: "Single Jar (210g)",
          servingSize: "Serves 1–2",
          imageUrl: "/images/products/biscoff-tiramisu.jpg",
          isEggless: true,
          isPureVeg: true,
          unitPricePaise: 39900,
          addOns: [],
          addOnUnitTotalPaise: 0,
          quantity: 1,
          lineTotalPaise: 39900,
          prepTimeMinutes: 35,
          stockScope: "daily",
        },
      ],
      totalsSnapshot: {
        itemsSubtotalPaise: 74800,
        discountPaise: 7500,
        couponCode: "SOGNO75",
        packagingFeePaise: 2000,
        deliveryFeePaise: 4000,
        peakSurchargePaise: 0,
        taxPaise: 0,
        gstRatePercent: 0,
        gstPriceInclusive: true,
        grandTotalPaise: 73300,
        refundedTotalPaise: 0,
      },
      policySnapshot: {
        cancellationWindowMinutes: 15,
        cancellationPolicySummary: storeSettings.cancellationPolicySummary,
        refundPolicySummary: storeSettings.refundPolicySummary,
        paymentDeadlineMinutes: 30,
        upiIdAtOrder: storeSettings.paymentSettings.upiId,
        upiPayeeNameAtOrder: storeSettings.paymentSettings.upiPayeeName,
      },
      giftMessage: "Happy Birthday!",
      internalNotes: [],
      paymentMethod: "upi",
      paymentStatus: "proof_submitted",
      orderStatus: "payment_review",
      inventoryState: "reserved",
      slotReserved: false,
      paymentExpiresAt: expiresIn25m,
      paymentReminderSentAt: null,
      slotReminderSentAt: null,
      latestUtrNumber: "435190827361",
      latestProofSubmittedAt: new Date(now.getTime() - 12 * 60 * 1000).toISOString(),
      deliveryAssignment: { assigneeType: "unassigned" },
      trackingTokenHash: hashTrackingToken(demoToken),
      createdAt: created20mAgo,
      updatedAt: created20mAgo,
    });

    // Reserve stock for sample order
    const invClassic = inventory.find((i) => i.variantId === "var_classic_s");
    const invBiscoff = inventory.find((i) => i.variantId === "var_biscoff_s");
    if (invClassic) invClassic.reservedCount = 1;
    if (invBiscoff) invBiscoff.reservedCount = 1;

    paymentRecords.push({
      _id: "pay_demo1",
      orderId: "ord_demo1",
      orderNumber: sampleOrderNum,
      type: "payment",
      method: "upi",
      amountPaise: 73300,
      status: "proof_submitted",
      utrNumber: "435190827361",
      gatewayProvider: "manual",
      createdAt: created20mAgo,
      updatedAt: nowIso,
    });

    orderEvents.push(
      {
        _id: "evt_demo1",
        orderId: "ord_demo1",
        orderNumber: sampleOrderNum,
        eventType: "order_created",
        toOrderStatus: "awaiting_payment",
        toPaymentStatus: "pending_payment",
        actorType: "customer",
        actorName: "Ananya Verma",
        publicMessage: "Order placed. Awaiting manual UPI payment.",
        createdAt: created20mAgo,
      },
      {
        _id: "evt_demo2",
        orderId: "ord_demo1",
        orderNumber: sampleOrderNum,
        eventType: "payment_proof_submitted",
        fromOrderStatus: "awaiting_payment",
        toOrderStatus: "payment_review",
        fromPaymentStatus: "pending_payment",
        toPaymentStatus: "proof_submitted",
        actorType: "customer",
        actorName: "Ananya Verma",
        publicMessage: "Payment reference submitted. Our team is verifying receipt.",
        createdAt: new Date(now.getTime() - 12 * 60 * 1000).toISOString(),
      }
    );

    whatsappLogs.push({
      _id: "wal_demo1",
      orderId: "ord_demo1",
      orderNumber: sampleOrderNum,
      normalizedPhone: samplePhone,
      direction: "outbound",
      templateKey: "order_received_awaiting_payment",
      bodyPreview: `Order ${sampleOrderNum} received (₹733). Complete manual UPI payment within 30 mins.`,
      provider: "mock",
      providerMessageId: "mock_demo_001",
      status: "delivered",
      retryCount: 0,
      createdAt: created20mAgo,
      updatedAt: created20mAgo,
    });
  }

  return {
    storeSettings,
    deliveryConfig,
    deliveryZones,
    deliverySlots,
    adminUsers,
    staffUsers,
    categories,
    products,
    variants,
    inventory,
    coupons,
    customers,
    orders,
    orderEvents,
    paymentRecords,
    whatsappLogs,
  };
}
