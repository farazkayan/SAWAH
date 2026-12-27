# Sawah — Brand Guide & Creative Direction
## The Frame Index · Visual Identity & Storefront Constitution

This document defines the authoritative brand identity, design tokens, creative principles, and technical implementation rules for Sawah.

---

## 1. Brand Essence & Truth

### Who We Are
Sawah is an independent business run by two founders in Dhaka, Bangladesh. We started with a simple idea and bigger ambitions: to help people give their favourite photos a place in everyday life. We hope to grow Sawah into a bigger brand with more collections over time. This is the beginning.

### Approved Brand Story (Canonical)
> "Sawah began with two founders, a simple idea, and bigger ambitions: to help people give their favourite photos a place in everyday life.
>
> We're starting with handcrafted A4 picture frames in black and white, with portrait and landscape options and shatterproof acrylic glazing. Handcrafted and assembled with care in Dhaka. Customers can upload their own photos to preview them in a frame.
>
> We hope to grow Sawah into a bigger brand with more collections over time. This is the beginning."

### Non-Negotiable Boundaries
- **Always say "two founders."** Never describe the founders as students.
- **Never invent** ages, jobs, biographies, founding dates, workshops, warehouses, manufacturing facilities, business history, awards, or customer counts.
- **Ambition is part of our identity;** pretending to have already achieved that ambition is not.

---

## 2. Real Product Catalogue & Pricing

### The Core Catalogue
- **Size**: Standard ISO A4 only (210 × 297 mm).
- **Finishes**: Matte Charcoal Black and Studio Satin White only.
- **Orientations**: Vertical Portrait (210 × 297 mm) and Horizontal Landscape (297 × 210 mm).
- **Glazing**: Lightweight, crystal-clear, shatterproof acrylic front protection (2mm).
- **Custom Photo Studio**: Customers can upload their own digital photo, preview it in the frame in real time, and receive it printed and mounted at no extra fee.

### Authoritative Pricing Model
- **First Frame**: ৳499
- **Each Additional Frame**: ৳400 (automatic ৳99 saving per additional frame)
- **Mathematical Formula**: `Total = ৳499 + (Quantity - 1) × ৳400`
- **Bundle Savings**: `Savings = max(0, Quantity - 1) × ৳99`
- **Milestone Reference**:
  - 1 Frame: ৳499
  - 2 Frames: ৳899 (Save ৳99)
  - 3 Frames: ৳1,299 (Save ৳198)
  - 4 Frames: ৳1,699 (Save ৳297)
  - 5 Frames: ৳2,099 (Save ৳396)
  - *No upper limit of 4 frames exists.*
- **Custom Photo Framing**: Complimentary. The same formula applies whether buying a standard frame or personalizing with a personal photo.
- **Delivery**: Calculated separately at checkout (Dhaka only, ৳70 standard; free on orders of ৳5,000 or more).

---

## 3. Creative Concept: THE FRAME INDEX

The signature visual language is **THE FRAME INDEX** — a disciplined visual system inspired by picture-frame geometry, gallery labels, photographic contact sheets, and printed editorial layouts.

### Signature Devices
1. **The Frame Within the Frame**:
   - Double-frame hairline outlines.
   - Offset borders echoing outer moulding and inner mat window.
   - Layered frame silhouettes and intentional overlap between typography and framed artwork.
2. **The Index Label**:
   - Precise, functional typographic labels inspired by archive prints:
     `SAWAH / A4 FRAME`, `BLACK / PORTRAIT`, `WHITE / LANDSCAPE`, `YOUR PHOTO / YOUR FRAME`, `FRAME 01`.
   - On the website, labels are Manrope in sentence case at 12px or larger, so they stay readable on phones. Uppercase, widely tracked labels are kept for print and the homepage marquee.
3. **The Crop**:
   - Asymmetric, art-directed compositions where frames intersect or extend into layout zones.
   - Clean rectangular geometry — frames are rectangular; zero pill badges, zero floating blobs.

---

## 4. Design System & Tokens

### Palette
| Token | Hex | Role | Usage |
|---|---|---|---|
| **Paper** | `#F4F0E8` | Primary Background | The warm canvas for the entire storefront. |
| **Ink** | `#1F211D` | Text & Primary UI | Headlines, body copy, solid primary buttons. |
| **Signal** | `#F15B3B` | Signature Accent | Warm orange-red punctuation: hero graphic field, active indicators, rare key actions. |
| **Dust** | `#DED8CC` | Structural Separators | Hairline dividers, subtle card borders, secondary surfaces. |
| **Muted** | `#77766C` | Metadata & Secondary | Micro labels, specifications, breadcrumb links. |
| **White** | `#FFFFFF` | Contrast & Mats | Frame matting, crisp input backgrounds, clean contrast. |

### Typography
- **Display Face**: `Instrument Serif` (Google Fonts).
  - Used for hero headlines, major section titles, and key editorial pull quotes.
- **Interface Face**: `Manrope` (Google Fonts).
  - Used for navigation, body text, prices, buttons, labels, forms, and product details.
- **Numeric Figures**: Always `tabular-nums` for prices and quantities.

### Geometry & Spacing
- **Corners**: Clean rectangular forms. Small 2px radius on buttons (`rounded-[2px]`). No pill capsules or rounded-2xl cards.
- **Dividers**: Hairline 1px borders using Dust (`#DED8CC`) or subtle Ink opacity.
- **Motion**: Restrained compositor transitions (`160ms`–`240ms` with `cubic-bezier(0.16, 1, 0.3, 1)`). Respects `prefers-reduced-motion`.
