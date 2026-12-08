"use client";

import React, { useState } from "react";
import ImageUploader from "@/components/ui/image-uploader";
import { useDynamicStore } from "@/lib/dynamic-store-context";
import { useBrandColor } from "@/lib/brand-color-context";
import { useLanguage } from "@/lib/language-context";
import {
  Sparkles,
  Image as ImageIcon,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  Edit2,
  Check,
  Eye,
  Layers,
  ShoppingBag,
  ExternalLink,
  ChevronRight,
  FolderOpen,
  Menu,
  FileText,
  PhoneCall,
  HelpCircle,
  ShieldCheck,
} from "lucide-react";

export default function StoreCustomizerPage() {
  const { colorScheme } = useBrandColor();
  const { language } = useLanguage();
  const isEn = language === "en";

  const {
    state,
    updateHeroBanner,
    addHeroSlide,
    updateHeroSlide,
    deleteHeroSlide,
    updateTimeline,
    updateCategory,
    addCategory,
    deleteCategory,
    updateProduct,
    addProduct,
    deleteProduct,
    updateGalleryItem,
    addGalleryItem,
    deleteGalleryItem,
    updateDrawerMenu,
    updatePrimaryNavItem,
    updateCategorySectionTitle,
    updateCategorySubItem,
    updatePolicyItem,
    resetToDefaults,
  } = useDynamicStore();

  const [activeTab, setActiveTab] = useState<"banner" | "timeline" | "categories" | "products" | "menu" | "gallery">("banner");
  const [successMsg, setSuccessMsg] = useState("");

  // Banner edit state
  const [bannerForm, setBannerForm] = useState(state.heroBanner);
  const [newSlideUrl, setNewSlideUrl] = useState("");
  const [newSlideLink, setNewSlideLink] = useState("#products-section");

  // Timeline edit state
  const [timelineForm, setTimelineForm] = useState(state.timeline);

  // Category new / edit state
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [newCatImage, setNewCatImage] = useState("");
  const [newCatBn, setNewCatBn] = useState("");
  const [newCatEn, setNewCatEn] = useState("");
  const [newCatDept, setNewCatDept] = useState<"jewellery" | "hijab" | "home">("jewellery");

  // Product edit state
  const [editingProduct, setEditingProduct] = useState<any | null>(null);

  // Gallery new / edit state
  const [newGalleryTitle, setNewGalleryTitle] = useState("");
  const [newGalleryImage, setNewGalleryImage] = useState("");

  const triggerSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 4000);
  };

  const handleAddSlide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSlideUrl) return;
    const newSlide = {
      id: "slide-" + Date.now(),
      image: newSlideUrl,
      link: newSlideLink || "#products-section",
    };
    addHeroSlide(newSlide);
    setBannerForm({
      ...bannerForm,
      slides: [...(bannerForm.slides || []), newSlide],
    });
    setNewSlideUrl("");
    triggerSuccess(isEn ? "New banner slide added!" : "নতুন ব্যানার স্লাইড যুক্ত করা হয়েছে!");
  };

  const handleSaveBanner = (e: React.FormEvent) => {
    e.preventDefault();
    updateHeroBanner(bannerForm);
    triggerSuccess(isEn ? "Hero Banner updated successfully!" : "হিরো ব্যানার সফলভাবে আপডেট করা হয়েছে!");
  };

  const handleSaveTimeline = (e: React.FormEvent) => {
    e.preventDefault();
    updateTimeline(timelineForm);
    triggerSuccess(isEn ? "Timeline picture & milestones updated!" : "টাইমলাইন ছবি ও বিবরণ সফলভাবে আপডেট হয়েছে!");
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatBn || !newCatImage) return;
    const newId = `cat-${Date.now().toString().slice(-4)}`;
    addCategory({
      id: newId,
      department: newCatDept,
      bn: newCatBn,
      en: newCatEn || newCatBn,
      image: newCatImage,
      itemCount: 0,
    });
    setNewCatBn("");
    setNewCatEn("");
    setNewCatImage("");
    triggerSuccess(isEn ? "New category added!" : "নতুন ক্যাটাগরি সফলভাবে যুক্ত করা হয়েছে!");
  };

  const handleAddGalleryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGalleryImage || !newGalleryTitle) return;
    addGalleryItem({
      id: `g-${Date.now()}`,
      title: newGalleryTitle,
      titleEn: newGalleryTitle,
      caption: "Real customer unboxing picture",
      captionEn: "Real customer unboxing picture",
      img: newGalleryImage,
    });
    setNewGalleryTitle("");
    setNewGalleryImage("");
    triggerSuccess(isEn ? "Gallery image added!" : "গ্যালারি ছবি সফলভাবে যুক্ত হয়েছে!");
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto text-slate-100">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="p-2 rounded-xl text-white shadow-md"
              style={{ background: colorScheme.gradient }}
            >
              <Sparkles className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-white font-serif">
              {isEn ? "Dynamic Storefront Content & Images Manager" : "ডাইনামিক ওয়েবসাইট কন্টেন্ট ও ছবি পরিবর্তন ম্যানেজার"}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {isEn
              ? "Change every picture, banner, timeline, categories, and products dynamically with instant live preview."
              : "ওয়েবসাইটের ব্যানার, টাইমলাইন, ক্যাটাগরির ছবি, প্রোডাক্ট এবং ফেসবুক গ্যালারির যেকোনো ছবি সরাসরি পরিবর্তন করুন।"}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 border border-slate-700 shadow-sm"
          >
            <Eye className="w-4 h-4 text-amber-400" />
            <span>{isEn ? "View Live Store" : "লাইভ স্টোর দেখুন"}</span>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </a>

          <button
            type="button"
            onClick={() => {
              if (confirm(isEn ? "Reset all customizations to defaults?" : "সব কন্টেন্ট ও ছবি ডিফল্ট অবস্থায় ফিরিয়ে নেবেন?")) {
                resetToDefaults();
                setBannerForm(state.heroBanner);
                setTimelineForm(state.timeline);
                triggerSuccess(isEn ? "Reset to defaults." : "ডিফল্ট অবস্থায় রিস্টোর করা হয়েছে।");
              }
            }}
            className="px-3.5 py-2.5 rounded-xl bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 border border-rose-800/60 text-xs font-bold transition flex items-center gap-1.5"
            title="Reset"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isEn ? "Reset" : "রিসেট"}</span>
          </button>
        </div>
      </div>

      {/* Success Notification Alert */}
      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-700/80 text-emerald-200 text-xs font-bold flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800/80 scrollbar-none">
        {[
          { id: "banner", labelBn: "হিরো ব্যানার ও ব্যাকগ্রাউন্ড", labelEn: "Hero Banner & Bg", icon: ImageIcon },
          { id: "timeline", labelBn: "টাইমলাইন ছবি ও মাইলফলক", labelEn: "Timeline Image", icon: Sparkles },
          { id: "categories", labelBn: "ক্যাটাগরি ছবি ও নাম (১৮টি)", labelEn: "Categories (18)", icon: Layers },
          { id: "products", labelBn: "প্রোডাক্টস ও ফটো (১২টি)", labelEn: "Products & Photos", icon: ShoppingBag },
          { id: "menu", labelBn: "মেনু বার লিস্ট ও পলিসি", labelEn: "Menu Bar List & Policies", icon: Menu },
          { id: "gallery", labelBn: "ফেসবুক আনবক্সিং ফটো (৬টি)", labelEn: "Live Showcase (6)", icon: FolderOpen },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
                isActive
                  ? "text-white shadow-lg"
                  : "bg-[#1e293b] text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
              style={isActive ? { background: colorScheme.gradient } : {}}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isEn ? tab.labelEn : tab.labelBn}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Hero Banner */}
      {activeTab === "banner" && (
        <div className="bg-[#1e293b] rounded-3xl p-5 sm:p-7 border border-slate-700 shadow-xl space-y-6">
          <div className="border-b border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-amber-400" />
                <span>{isEn ? "Hero Carousel Slider (Auto-Rotating Images)" : "হিরো স্লাইডার ও ব্যানার ছবি (অটো রোটেটিং)"}</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isEn
                  ? "Manage full-width images that rotate automatically every 4 seconds like Dowas Deal."
                  : "Dowas Deal-এর মতো ৪ সেকেন্ড পর পর পরিবর্তন হওয়া ফুল-উইডথ স্লাইডার ছবি যোগ বা পরিবর্তন করুন।"}
              </p>
            </div>
            <span className="text-xs px-3 py-1 rounded-full bg-amber-400/10 text-amber-300 font-bold border border-amber-400/20">
              {(state.heroBanner.slides || []).length} {isEn ? "Slides Active" : "টি ছবি সক্রিয়"}
            </span>
          </div>

          {/* Add New Slide Form */}
          <form onSubmit={handleAddSlide} className="p-4 rounded-2xl bg-[#0f172a] border border-slate-700 space-y-3">
            <h3 className="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>{isEn ? "Add New Slide Image" : "নতুন স্লাইড ছবি যোগ করুন"}</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <ImageUploader
                  label={isEn ? "Image URL / Link" : "ছবির সরাসরি লিঙ্ক (Direct Image URL)"}
                  value={newSlideUrl}
                  onChange={setNewSlideUrl}
                  placeholder="https://... বা /my-image.jpg"
                  previewSize="md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  {isEn ? "Click Action / Target Link" : "ক্লিক করলে যে পেইজে যাবে"}
                </label>
                <input
                  type="text"
                  value={newSlideLink}
                  onChange={(e) => setNewSlideLink(e.target.value)}
                  placeholder="#products-section"
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-[#1e293b] text-xs text-white"
                />
              </div>
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-white font-bold text-xs shadow-md flex items-center gap-1.5 transition transform active:scale-95"
                style={{ background: colorScheme.gradient }}
              >
                <Plus className="w-4 h-4" />
                <span>{isEn ? "Add Slide to Carousel" : "স্লাইডারে যোগ করুন"}</span>
              </button>
            </div>
          </form>

          {/* Current Slides List */}
          <div className="space-y-3">
            <h3 className="text-xs font-black text-slate-300 uppercase tracking-wider">
              {isEn ? "Active Carousel Slides" : "বর্তমান স্লাইড তালিকা (ক্রমানুসারে শো হবে)"}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(state.heroBanner.slides || []).map((slide, idx) => (
                <div
                  key={slide.id}
                  className="p-3 rounded-2xl bg-[#0f172a] border border-slate-700/80 space-y-2 relative group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-300">
                      #{idx + 1} {isEn ? "Slide" : "স্লাইড"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(isEn ? "Delete this slide?" : "এই স্লাইড মুছে ফেলবেন?")) {
                          deleteHeroSlide(slide.id);
                          triggerSuccess(isEn ? "Slide deleted!" : "স্লাইড মুছে ফেলা হয়েছে!");
                        }
                      }}
                      className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 transition"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="relative aspect-[16/6] rounded-xl overflow-hidden bg-black/60 border border-slate-800">
                    <img
                      src={slide.image}
                      alt={`Slide ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <ImageUploader
                    label={isEn ? "Update Image URL:" : "ছবির লিংক পরিবর্তন করুন:"}
                    value={slide.image}
                    onChange={(url) => updateHeroSlide(slide.id, { image: url })}
                    previewSize="sm"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "timeline" && (
        <div className="bg-[#1e293b] rounded-3xl p-5 sm:p-7 border border-slate-700 shadow-xl space-y-6">
          <div className="border-b border-slate-800 pb-3">
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>{isEn ? "Brand Heritage Timeline Image & Milestones" : "ব্র্যান্ড টাইমলাইন ছবি ও বিবরণ পরিবর্তন"}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {isEn ? "Update the timeline banner image and milestone cards." : "টাইমলাইনের ছবি বা ছবির লিঙ্ক পরিবর্তন করুন।"}
            </p>
          </div>

          <form onSubmit={handleSaveTimeline} className="space-y-4">
            <div>
              <ImageUploader
                label={isEn ? "Timeline Image URL / Path" : "টাইমলাইনের ছবির লিঙ্ক (URL বা ফাইল পাথ)"}
                value={timelineForm.image}
                onChange={(url) => setTimelineForm({ ...timelineForm, image: url })}
                placeholder="/elegant-ingenue-timeline.jpg"
                previewSize="lg"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                {isEn
                  ? "Default: /elegant-ingenue-timeline.jpg — upload a file or paste any image URL"
                  : "ডিফল্ট: /elegant-ingenue-timeline.jpg — ছবি আপলোড করুন বা URL পেস্ট করুন"}
              </p>
            </div>

            {/* Timeline Live Image Preview */}
            {timelineForm.image && (
              <div className="pt-2">
                <label className="block text-xs font-bold text-slate-400 mb-1.5">
                  {isEn ? "Current Timeline Image Preview:" : "টাইমলাইনের বর্তমান ছবির প্রিভিউ:"}
                </label>
                <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-900 shadow-xl max-h-72">
                  <img
                    src={timelineForm.image}
                    alt="Timeline Preview"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  {isEn ? "Section Title (Bangla)" : "সেকশন টাইটেল (বাংলা)"}
                </label>
                <input
                  type="text"
                  value={timelineForm.titleBn}
                  onChange={(e) => setTimelineForm({ ...timelineForm, titleBn: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-[#0f172a] text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  {isEn ? "Section Subtitle (Bangla)" : "সাবটাইটেল (বাংলা)"}
                </label>
                <input
                  type="text"
                  value={timelineForm.subtitleBn}
                  onChange={(e) => setTimelineForm({ ...timelineForm, subtitleBn: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-[#0f172a] text-xs text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="py-3 px-6 rounded-2xl text-white font-black text-xs shadow-lg flex items-center gap-2 transition"
              style={{ background: colorScheme.gradient }}
            >
              <Save className="w-4 h-4" />
              <span>{isEn ? "Save Timeline Changes" : "টাইমলাইন পরিবর্তন সেভ করুন"}</span>
            </button>
          </form>
        </div>
      )}

      {/* Tab 3: Categories & Pictures */}
      {activeTab === "categories" && (
        <div className="space-y-6">
          {/* Add Category Form */}
          <div className="bg-[#1e293b] rounded-3xl p-5 sm:p-6 border border-slate-700 shadow-xl space-y-4">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>{isEn ? "Add New Category & Image" : "নতুন ক্যাটাগরি ও ছবি যুক্ত করুন"}</span>
            </h3>

            <form onSubmit={handleAddCategory} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  {isEn ? "Category Name (Bangla)" : "ক্যাটাগরির নাম (বাংলা)"}
                </label>
                <input
                  type="text"
                  required
                  value={newCatBn}
                  onChange={(e) => setNewCatBn(e.target.value)}
                  placeholder="যেমন: সোনার চুড়ি"
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-[#0f172a] text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  {isEn ? "Category Name (English)" : "ক্যাটাগরির নাম (English)"}
                </label>
                <input
                  type="text"
                  value={newCatEn}
                  onChange={(e) => setNewCatEn(e.target.value)}
                  placeholder="e.g. Gold Bangles"
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-[#0f172a] text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  {isEn ? "Department" : "ডিপার্টমেন্ট"}
                </label>
                <select
                  value={newCatDept}
                  onChange={(e) => setNewCatDept(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-[#0f172a] text-xs text-white"
                >
                  <option value="jewellery">💍 Jewellery (গহনা)</option>
                  <option value="hijab">🧕 Hijab (হিজাব)</option>
                  <option value="home">🛏️ Home Decor (হোম ডেকোর)</option>
                </select>
              </div>

              <div>
                <ImageUploader
                  label={isEn ? "Image URL" : "ছবির লিঙ্ক (Image URL)"}
                  value={newCatImage}
                  onChange={setNewCatImage}
                  placeholder="https://images.unsplash.com/..."
                  previewSize="md"
                />
                <button
                  type="submit"
                  className="w-full mt-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition"
                >
                  {isEn ? "Add Category" : "ক্যাটাগরি যোগ করুন"}
                </button>
              </div>
            </form>
          </div>

          {/* Existing Categories Grid with in-place image updater */}
          <div className="bg-[#1e293b] rounded-3xl p-5 sm:p-6 border border-slate-700 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-black text-white">
                  {isEn ? "Manage All Category Images & Titles" : "সব ক্যাটাগরির ছবি ও নাম পরিবর্তন করুন"}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {isEn ? "Type any image URL to replace the category picture instantly." : "যেকোনো ক্যাটাগরির ছবির URL পরিবর্তন করলেই সাথে সাথে আপডেট হবে।"}
                </p>
              </div>
              <span className="text-xs text-amber-400 font-bold">
                {state.categories.length} {isEn ? "Categories" : "টি ক্যাটাগরি"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {state.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="p-3.5 rounded-2xl bg-[#0f172a] border border-slate-700 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={cat.image}
                      alt={cat.bn}
                      className="w-14 h-14 rounded-xl object-cover border border-slate-600 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-white truncate">{cat.bn}</div>
                      <div className="text-[10px] text-slate-400 truncate">{cat.en}</div>
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-slate-800 text-amber-300 font-bold uppercase mt-1 inline-block">
                        {cat.department}
                      </span>
                    </div>
                  </div>

                  <div className="pt-1">
                    <ImageUploader
                      label={isEn ? "Image URL:" : "ছবির লিঙ্ক:"}
                      value={cat.image}
                      onChange={(url) => updateCategory(cat.id, { image: url })}
                      previewSize="sm"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                    <input
                      type="text"
                      value={cat.bn}
                      onChange={(e) => updateCategory(cat.id, { bn: e.target.value })}
                      className="text-xs font-bold bg-transparent text-slate-200 border-b border-transparent hover:border-slate-600 focus:border-amber-400 focus:outline-none w-3/4"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Delete category "${cat.bn}"?`)) deleteCategory(cat.id);
                      }}
                      className="p-1 rounded-lg hover:bg-rose-950/50 text-slate-500 hover:text-rose-400 transition"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Products & Pictures */}
      {activeTab === "products" && (
        <div className="bg-[#1e293b] rounded-3xl p-5 sm:p-6 border border-slate-700 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-black text-white">
                {isEn ? "Change Product Photos & Details" : "প্রোডাক্টের ছবি ও তথ্য পরিবর্তন করুন"}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isEn ? "Edit picture URL, title and price of any product." : "প্রতিটি পণ্যের ছবি, নাম এবং মূল্য সরাসরি পরিবর্তন করুন।"}
              </p>
            </div>
            <span className="text-xs text-amber-400 font-bold">
              {state.products.length} {isEn ? "Products" : "টি প্রোডাক্ট"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.products.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-2xl bg-[#0f172a] border border-slate-700 space-y-3 flex flex-col justify-between"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={p.image}
                    alt={p.title}
                    className="w-16 h-16 rounded-xl object-cover border border-slate-600 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-white line-clamp-2">{p.title}</div>
                    <div className="text-xs font-black text-amber-400 mt-1">৳{p.price}</div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <ImageUploader
                    label={isEn ? "Product Picture URL:" : "প্রোডাক্ট ছবির লিঙ্ক (URL):"}
                    value={p.image}
                    onChange={(url) => updateProduct(p.id, { image: url })}
                    previewSize="sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400">
                      {isEn ? "Price (৳):" : "মূল্য (৳):"}
                    </label>
                    <input
                      type="number"
                      value={p.price}
                      onChange={(e) => updateProduct(p.id, { price: Number(e.target.value) })}
                      className="w-full px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900 text-xs text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400">
                      {isEn ? "Regular Price (৳):" : "আগের মূল্য (৳):"}
                    </label>
                    <input
                      type="number"
                      value={p.regularPrice}
                      onChange={(e) => updateProduct(p.id, { regularPrice: Number(e.target.value) })}
                      className="w-full px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      
      {/* Tab: Menu Bar List Customizer (Dynamic Drawer Menu) */}
      {activeTab === "menu" && (
        <div className="space-y-6">
          {/* Top Banner Notice */}
          <div className="bg-gradient-to-r from-amber-500/10 via-slate-900 to-slate-900 p-5 rounded-3xl border border-amber-500/30 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold mb-2">
                <Menu className="w-3.5 h-3.5" />
                <span>{isEn ? "Live Drawer Menu Editor" : "মেনু বার লাইভ এডিটর"}</span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-white">
                {isEn ? "Customize All Menu Bar Lists, Categories & Policies" : "মেনু বারের সব লেখা, ক্যাটাগরি ও পলিসি পরিবর্তন করুন"}
              </h2>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                {isEn
                  ? "Changes made here update the Left Drawer (hamburger menu) instantly on the live website without editing any code."
                  : "এখানে যেকোনো নাম, ক্যাটাগরি বা ফোন নম্বর পরিবর্তন করলেই সাথে সাথে ওয়েবসাইটের বাম পাশের মেনু বারে আপডেট হয়ে যাবে।"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => triggerSuccess(isEn ? "All menu changes saved!" : "সব মেনু পরিবর্তন সফলভাবে সংরক্ষিত হয়েছে!")}
              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-lg shadow-amber-400/20 transition flex items-center justify-center gap-2 shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{isEn ? "Saved Automatically" : "অটো-সেভ সক্রিয়"}</span>
            </button>
          </div>

          {/* Section 1: Primary Menu Items */}
          <div className="bg-[#1e293b] rounded-3xl p-5 sm:p-6 border border-slate-700 shadow-xl space-y-4">
            <div className="border-b border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>{isEn ? "1. Primary Menu Navigation Links" : "১. মূল মেনু বাটনসমূহ (Primary Navigation Links)"}</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {isEn ? "Edit button labels, English text, and badges shown at the top of the menu." : "মেনুর শীর্ষে প্রদর্শিত বাটনগুলোর বাংলা নাম, ইংরেজি নাম এবং ব্যাজ পরিবর্তন করুন।"}
                </p>
              </div>
              <span className="text-xs text-amber-400 font-bold">
                {(state.drawerMenu?.primaryNavItems || []).length} {isEn ? "Items" : "টি বাটন"}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {(state.drawerMenu?.primaryNavItems || []).map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl bg-[#0f172a] border border-slate-700/80 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      ID: #{item.id}
                    </span>
                    {item.badge && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[9px] font-black uppercase">
                        {item.badge}
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">
                      {isEn ? "Bangla Label:" : "বাংলা নাম:"}
                    </label>
                    <input
                      type="text"
                      value={item.labelBn}
                      onChange={(e) => {
                        updatePrimaryNavItem(item.id, { labelBn: e.target.value });
                        triggerSuccess(isEn ? "Menu item updated!" : "মেনু আপডেট হয়েছে!");
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#1e293b] text-xs text-white focus:outline-none focus:border-amber-400/60"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">
                      {isEn ? "English Label:" : "ইংরেজি নাম:"}
                    </label>
                    <input
                      type="text"
                      value={item.labelEn}
                      onChange={(e) => {
                        updatePrimaryNavItem(item.id, { labelEn: e.target.value });
                        triggerSuccess(isEn ? "Menu item updated!" : "মেনু আপডেট হয়েছে!");
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#1e293b] text-xs text-white focus:outline-none focus:border-amber-400/60"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">
                      {isEn ? "Badge (Optional):" : "ব্যাজ (যেমন NEW, HOT, ইত্যাদি):"}
                    </label>
                    <input
                      type="text"
                      value={item.badge || ""}
                      onChange={(e) => {
                        updatePrimaryNavItem(item.id, { badge: e.target.value });
                        triggerSuccess(isEn ? "Badge updated!" : "ব্যাজ আপডেট হয়েছে!");
                      }}
                      placeholder="যেমন: HOT বা NEW"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#1e293b] text-xs text-amber-300 placeholder-slate-600 focus:outline-none focus:border-amber-400/60"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 2: Dropdown Category Sections & Sub-items */}
          <div className="bg-[#1e293b] rounded-3xl p-5 sm:p-6 border border-slate-700 shadow-xl space-y-6">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-400" />
                <span>{isEn ? "2. Category Dropdown Groups & Sub-items" : "২. ক্যাটাগরি ড্রপডাউন গ্রুপ ও সাব-আইটেমস"}</span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isEn
                  ? "Edit the group headers (Jewellery, Hijabs, Home) and all sub-categories inside the menu."
                  : "মেনু বারের ৩টি প্রধান গ্রুপ (জুয়েলারি, হিজাব, বেডশিট) এবং এর ভেতরের প্রতিটি সাব-ক্যাটাগরির নাম পরিবর্তন করুন।"}
              </p>
            </div>

            <div className="space-y-6">
              {(state.drawerMenu?.categorySections || []).map((group, groupIdx) => (
                <div
                  key={group.id}
                  className="p-4 sm:p-5 rounded-2xl bg-[#0f172a] border border-slate-700/80 space-y-4"
                >
                  {/* Group Header Edit */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-amber-400/20 text-amber-300 flex items-center justify-center text-xs font-black">
                        #{groupIdx + 1}
                      </span>
                      <span className="text-xs font-bold text-white uppercase tracking-wider">
                        {group.titleBn} / {group.title}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full sm:w-auto">
                      <input
                        type="text"
                        value={group.titleBn}
                        onChange={(e) => {
                          updateCategorySectionTitle(group.id, e.target.value, group.title);
                          triggerSuccess(isEn ? "Group title updated!" : "গ্রুপ নাম আপডেট হয়েছে!");
                        }}
                        placeholder="গ্রুপের বাংলা নাম"
                        className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#1e293b] text-xs text-white"
                      />
                      <input
                        type="text"
                        value={group.title}
                        onChange={(e) => {
                          updateCategorySectionTitle(group.id, group.titleBn, e.target.value);
                          triggerSuccess(isEn ? "Group title updated!" : "গ্রুপ নাম আপডেট হয়েছে!");
                        }}
                        placeholder="Group English Name"
                        className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#1e293b] text-xs text-white"
                      />
                    </div>
                  </div>

                  {/* Sub-items Grid */}
                  <div className="space-y-2">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {isEn ? "Sub-categories List in this group:" : "এই গ্রুপের ভেতরের সাব-ক্যাটাগরি তালিকা:"}
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {group.items.map((sub) => (
                        <div
                          key={sub.id}
                          className="p-2.5 rounded-xl bg-[#1e293b] border border-slate-700/60 space-y-1.5"
                        >
                          <span className="text-[9px] text-slate-500 font-bold block uppercase">
                            ID: {sub.id}
                          </span>
                          <input
                            type="text"
                            value={sub.nameBn}
                            onChange={(e) => {
                              updateCategorySubItem(group.id, sub.id, e.target.value, sub.name);
                              triggerSuccess(isEn ? "Sub-item updated!" : "সাব-ক্যাটাগরি আপডেট হয়েছে!");
                            }}
                            placeholder="বাংলা নাম"
                            className="w-full px-2 py-1 rounded-md border border-slate-700 bg-[#0f172a] text-xs text-white"
                          />
                          <input
                            type="text"
                            value={sub.name}
                            onChange={(e) => {
                              updateCategorySubItem(group.id, sub.id, sub.nameBn, e.target.value);
                              triggerSuccess(isEn ? "Sub-item updated!" : "সাব-ক্যাটাগরি আপডেট হয়েছে!");
                            }}
                            placeholder="English Name"
                            className="w-full px-2 py-1 rounded-md border border-slate-700 bg-[#0f172a] text-[11px] text-slate-300"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: Contact Info & Policy Content */}
          <div className="bg-[#1e293b] rounded-3xl p-5 sm:p-6 border border-slate-700 shadow-xl space-y-4">
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-400" />
                <span>{isEn ? "3. Contact Info, Helpline & Store Policies" : "৩. যোগাযোগের তথ্য, হেল্পলাইন ও স্টোর পলিসি"}</span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isEn
                  ? "Edit phone numbers, WhatsApp, delivery charges, and policy details opened from the menu."
                  : "মেনুর নিচের Contact, Delivery Policy, Terms ইত্যাদিতে ক্লিক করলে যা দেখানো হয় তা সরাসরি এখান থেকে লিখুন।"}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(state.drawerMenu?.infoPolicies || []).map((policy) => (
                <div
                  key={policy.id}
                  className="p-4 rounded-2xl bg-[#0f172a] border border-slate-700 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs font-bold text-amber-300">
                      {policy.labelBn}
                    </span>
                    <span className="text-[9px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-400 uppercase font-bold">
                      {policy.id}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">
                      {isEn ? "Modal Title:" : "পপ-আপ টাইটেল:"}
                    </label>
                    <input
                      type="text"
                      value={policy.title}
                      onChange={(e) => {
                        updatePolicyItem(policy.id, { title: e.target.value });
                        triggerSuccess(isEn ? "Policy title updated!" : "পলিসি টাইটেল আপডেট হয়েছে!");
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#1e293b] text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 mb-1">
                      {isEn ? "Details / Contact Information:" : "বিস্তারিত তথ্য বা বিবরণ:"}
                    </label>
                    <textarea
                      rows={4}
                      value={policy.content}
                      onChange={(e) => {
                        updatePolicyItem(policy.id, { content: e.target.value });
                        triggerSuccess(isEn ? "Policy content updated!" : "পলিসি বিবরণ আপডেট হয়েছে!");
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-700 bg-[#1e293b] text-xs text-slate-200 leading-relaxed font-sans"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Facebook Live Gallery (6 Items) */}
      {activeTab === "gallery" && (
        <div className="space-y-6">
          {/* Add Gallery Photo Form */}
          <div className="bg-[#1e293b] rounded-3xl p-5 sm:p-6 border border-slate-700 shadow-xl space-y-4">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>{isEn ? "Add Facebook Live / Unboxing Photo" : "নতুন লাইভ আনবক্সিং ফটো যুক্ত করুন"}</span>
            </h3>

            <form onSubmit={handleAddGalleryItem} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  {isEn ? "Photo Title" : "ছবির শিরোনাম"}
                </label>
                <input
                  type="text"
                  required
                  value={newGalleryTitle}
                  onChange={(e) => setNewGalleryTitle(e.target.value)}
                  placeholder="যেমন: ব্রাইডাল কুন্দন মেগা সেট"
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-[#0f172a] text-xs text-white"
                />
              </div>

              <div>
                <ImageUploader
                  label={isEn ? "Photo Image URL" : "ছবির লিঙ্ক (URL)"}
                  value={newGalleryImage}
                  onChange={setNewGalleryImage}
                  placeholder="https://images.unsplash.com/..."
                  previewSize="md"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition"
                >
                  {isEn ? "Add Photo" : "ফটো যোগ করুন"}
                </button>
              </div>
            </form>
          </div>

          {/* Manage 6 Gallery Photos */}
          <div className="bg-[#1e293b] rounded-3xl p-5 sm:p-6 border border-slate-700 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-black text-white">
                  {isEn ? "6 Facebook Live & Unboxing Photos" : "৬টি ফেসবুক লাইভ ও আনবক্সিং ফটো এডিটর"}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {isEn ? "Change the image URL or title of any of the 6 showcase cards." : "যেকোনো কার্ডের ছবির লিঙ্ক পেস্ট করে সরাসরি ফটো পরিবর্তন করুন।"}
                </p>
              </div>
              <span className="text-xs text-amber-400 font-bold">
                {state.galleryItems.length} {isEn ? "Photos" : "টি ছবি"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {state.galleryItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl bg-[#0f172a] border border-slate-700 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={item.img}
                      alt={item.title}
                      className="w-16 h-16 rounded-xl object-cover border border-slate-600 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        #{idx + 1} {item.title}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">{item.caption}</div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-400">
                      {isEn ? "Photo Image URL:" : "ছবির লিঙ্ক (URL):"}
                    </label>
                    <input
                      type="text"
                      value={item.img}
                      onChange={(e) => updateGalleryItem(item.id, { img: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-[11px] text-white"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) => updateGalleryItem(item.id, { title: e.target.value })}
                      className="text-xs font-bold bg-transparent text-slate-200 border-b border-transparent hover:border-slate-600 focus:border-amber-400 focus:outline-none w-3/4"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Delete photo "${item.title}"?`)) deleteGalleryItem(item.id);
                      }}
                      className="p-1 rounded-lg hover:bg-rose-950/50 text-slate-500 hover:text-rose-400 transition"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
