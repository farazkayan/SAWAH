# SAWAH Product Compose Specification

**Format Identifier**: `sawah-products/v1`  
**Purpose**: Developer-friendly bulk configuration format for defining handcrafted contemporary picture frames in the SAWAH Catalogue. Inspired by CasaOS Docker Compose.

---

## 1. Document Structure

A valid SAWAH Product Compose configuration is a standard YAML document with `format: sawah-products/v1` and a `products` list.

```yaml
format: sawah-products/v1

# Optional global defaults applied to every product
defaults:
  currency: "BDT"
  status: "draft"
  glazing: "Clear Optical Acrylic Glazing"
  profile_depth: "24mm"
  profile_width: "20mm"

products:
  - name: "Classic White Frame · Portrait"
    tagline: "Studio satin white architectural profile"
    description: "Handcrafted contemporary A4 frame in quiet studio satin white."
    price: 499
    currency: "BDT"
    colour: "White"
    orientation: "portrait"
    dimensions:
      width: 210
      height: 297
      unit: "mm"
    collection: "The White Collection"
    category: "Frames"
    featured: true
    tags:
      - minimal
      - contemporary
      - satin-white
```

---

## 2. Root Properties

| Property | Type | Required | Description |
|---|---|---|---|
| `format` | `string` | **Yes** | Must be strictly `"sawah-products/v1"`. |
| `products` | `array` | **Yes** | A list of 1 or more product objects. |
| `default_currency` | `string` | No | Default currency for all products (e.g. `"BDT"`). |
| `defaults` | `object` | No | Default values inherited by all products in the file. |

---

## 3. Product Properties Specification

### 3.1 Required Properties

| Field | Type | Description & Constraints |
|---|---|---|
| `name` | `string` | The product title (e.g. `"A4 Black Frame · Landscape"`). Must not be blank. Min 2 chars. |

### 3.2 Core Physical & Catalogue Properties

| Field | Type | Allowed Values | Default | Description |
|---|---|---|---|---|
| `slug` | `string` | Alphanumeric with hyphens (`a-z0-9-`) | Auto-generated from `name` | Unique URL identifier for `/products/:slug`. |
| `price` / `base_price` | `number` | Integer $\ge 0$ | `499` | Base price in BDT (৳). Must not be negative. |
| `currency` | `string` | `"BDT"`, `"TK"`, `"৳"` | `"BDT"` | Currency code identifier. |
| `colour` / `color` / `finish` | `string` | `"black"`, `"white"`, `"Matte Black"`, `"Studio White"` (case-insensitive) | `"black"` | Frame finish tone. Standard SAWAH frames are single-finish. |
| `orientation` | `string` | `"portrait"`, `"landscape"` (case-insensitive) | Inferred from dimensions or `"portrait"` | Hanging orientation. |
| `dimensions` | `string` \| `object` | See Section 3.3 | `"210 × 297 mm"` | Frame outer/inner dimensions. |
| `tagline` | `string` | Any text | Auto-generated from dimensions | Short summary displayed below title. |
| `description` | `string` | Any text | `""` | Detailed description of the craft and materials. |
| `status` | `string` | `"draft"`, `"published"`, `"archived"` | `"draft"` | Product publication state. Defaults to `draft` so images can be attached before publishing. |
| `collection` / `collections` | `string` \| `string[]` | Title, slug, or UUID of an existing collection | `[]` | Curated collections to associate this frame with. |
| `category` | `string` | `"Frames"`, `"Picture Frames"`, `"Contemporary Frames"`, `"Wall Art"` | `"Frames"` | Primary product category. |
| `featured` | `boolean` | `true`, `false` | `false` | Featured on homepage showcase reel. |
| `sort_order` / `sortOrder` | `integer` | Any integer | `0` | Storefront catalog display order (lower = earlier). |

### 3.3 Dimensions Formatting

`dimensions` may be specified either as:

1. A formatted string:
   ```yaml
   dimensions: "210 × 297 mm"
   ```
2. Or a structured object:
   ```yaml
   dimensions:
     width: 210
     height: 297
     unit: "mm"
   ```
   When `width` is greater than `height`, orientation is automatically inferred as `landscape` unless explicitly specified.

### 3.4 Hardware & Craft Specifications

| Field | Type | Default | Description |
|---|---|---|---|
| `profile_depth` | `string` | `"24mm"` | Depth from front face to wall. |
| `profile_width` | `string` | `"20mm"` | Width of frame border face. |
| `glazing` | `string` | `"Clear Optical Acrylic Glazing"` | Optical glazing material. |
| `weight_estimate` | `string` | `"1.1 kg"` | Total frame weight estimate. |
| `tags` | `string[]` | `[]` | Search and categorization tags. |
| `materials` | `string[]` | Default SAWAH craft materials | List of handcrafted materials. |
| `attributes` | `object` | `{}` | Custom metadata key-values. |

---

## 4. Exclusion of Images

In accordance with SAWAH architectural standards:
- Base64 image payloads and remote image URLs are **deliberately excluded** from the Compose specification.
- Imported products enter the creation workflow with structured metadata populated.
- Administrators manually attach high-resolution WebP photographs using the existing `ProductImageManager` direct Backblaze B2 pipeline.

---

## 5. Examples

### Single Frame Example

```yaml
format: sawah-products/v1

products:
  - name: "Matte Charcoal Frame · Landscape"
    tagline: "Contemporary architectural profile · 297 × 210 mm"
    description: "Handcrafted contemporary landscape frame with shatterproof acrylic front protection and protective backing board. Handcrafted and assembled with care in Dhaka."
    price: 499
    currency: "BDT"
    colour: "Black"
    orientation: "landscape"
    dimensions:
      width: 297
      height: 210
      unit: "mm"
    collection: "The Black Collection"
    category: "Frames"
    featured: true
    tags:
      - matte-charcoal
      - landscape
```

### Curated Pair (Diptych) Import

```yaml
format: sawah-products/v1

defaults:
  price: 499
  currency: "BDT"
  category: "Frames"
  status: "draft"

products:
  - name: "Studio White Frame · Portrait"
    colour: "White"
    orientation: "portrait"
    dimensions: "210 × 297 mm"
    collection: "The White Collection"
    tags:
      - satin-white
      - portrait

  - name: "Studio White Frame · Landscape"
    colour: "White"
    orientation: "landscape"
    dimensions: "297 × 210 mm"
    collection: "The White Collection"
    tags:
      - satin-white
      - landscape
```
