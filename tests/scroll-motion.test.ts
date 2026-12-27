import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import {
  GALLERY_EASE,
  SCROLL_REVEAL_DEFAULTS,
  computeParallaxRange,
  computeStaggerDelay,
  resolveRevealState,
} from '../src/utils/scroll-motion';
import {
  MountEntrance,
  ScrollParallax,
  ScrollProgressRule,
  ScrollReveal,
  ScrollRule,
  ScrollStaggerGroup,
  ScrollStaggerItem,
} from '../src/components/ui/ScrollMotion';
import { RouterProvider } from '../src/context/RouterContext';
import { EditorialMarquee } from '../src/components/home/EditorialMarquee';
import { CustomFramingSpotlight } from '../src/components/home/CustomFramingSpotlight';
import { FinalConversionSection } from '../src/components/home/FinalConversionSection';
import { CuratedCollectionsSection } from '../src/components/home/CuratedCollectionsSection';
import { COLLECTIONS } from '../src/data/collections';
import { PRODUCTS } from '../src/data/products';

describe('SAWAH Homepage Scroll Motion System', () => {
  describe('1. Pure Motion Configuration & Clamping Helpers', () => {
    it('defines calm architectural easing without bounce overshoot', () => {
      assert.equal(GALLERY_EASE.length, 4);
      assert.ok(GALLERY_EASE[1] <= 1 && GALLERY_EASE[3] <= 1);
    });

    it('bounds stagger delays cleanly for long sequences and invalid inputs', () => {
      assert.equal(computeStaggerDelay(0), 0);
      assert.equal(computeStaggerDelay(1, 0.08, 0.04), 0.12);
      assert.equal(computeStaggerDelay(20, 0.09, 0.04, 0.36), 0.36);
      assert.equal(computeStaggerDelay(-3, 0.08, 0.02), 0.02);
      assert.equal(computeStaggerDelay(Number.NaN, 0.08, 0.05), 0.05);
    });

    it('clamps parallax depth symmetrically and zeroes cleanly under reduced motion', () => {
      assert.deepEqual(computeParallaxRange(18, false), [18, -18]);
      assert.deepEqual(computeParallaxRange(-16, false), [-16, 16]);
      assert.deepEqual(computeParallaxRange(120, false), [
        SCROLL_REVEAL_DEFAULTS.maxParallaxPx,
        -SCROLL_REVEAL_DEFAULTS.maxParallaxPx,
      ]);
      assert.deepEqual(computeParallaxRange(24, true), [0, 0]);
      assert.deepEqual(computeParallaxRange(Number.NaN, false), [0, 0]);
    });

    it('disables hidden initial offsets on SSR and prefers-reduced-motion', () => {
      const ssr = resolveRevealState({ reducedMotion: false, isServer: true, distance: 24 });
      assert.deepEqual(ssr, {
        shouldAnimate: false,
        initialOpacity: 1,
        initialY: 0,
        initialScale: 1,
      });

      const reduced = resolveRevealState({ reducedMotion: true, isServer: false, distance: 24 });
      assert.deepEqual(reduced, {
        shouldAnimate: false,
        initialOpacity: 1,
        initialY: 0,
        initialScale: 1,
      });

      const clientUp = resolveRevealState({
        reducedMotion: false,
        isServer: false,
        distance: 20,
        direction: 'up',
        scale: 1.025,
      });
      assert.deepEqual(clientUp, {
        shouldAnimate: true,
        initialOpacity: 0,
        initialY: 20,
        initialScale: 1.025,
      });

      const clientDown = resolveRevealState({
        reducedMotion: false,
        isServer: false,
        distance: 15,
        direction: 'down',
      });
      assert.equal(clientDown.initialY, -15);
    });
  });

  describe('2. SSR & Static Markup Safety Across Homepage Motion Components', () => {
    it('renders ScrollMotion primitives cleanly in Node SSR without hiding content', () => {
      const html = renderToString(
        React.createElement(
          React.Fragment,
          null,
          React.createElement(ScrollProgressRule, null),
          React.createElement(MountEntrance, null, React.createElement('h1', null, 'Hero Title')),
          React.createElement(ScrollReveal, null, React.createElement('p', null, 'Gallery Story')),
          React.createElement(ScrollRule, null),
          React.createElement(ScrollParallax, { offset: 18 }, React.createElement('span', null, 'Framed')),
          React.createElement(
            ScrollStaggerGroup,
            null,
            React.createElement(ScrollStaggerItem, null, React.createElement('span', null, 'Staggered Copy'))
          )
        )
      );

      assert.ok(html.includes('Hero Title'));
      assert.ok(html.includes('Gallery Story'));
      assert.ok(html.includes('Framed'));
      assert.ok(html.includes('Staggered Copy'));
      assert.equal(html.includes('opacity:0'), false);
    });

    it('renders all animated homepage sections cleanly in SSR with full content', () => {
      const html = renderToString(
        React.createElement(
          RouterProvider,
          null,
          React.createElement(
            'div',
            null,
            React.createElement(EditorialMarquee, null),
            React.createElement(CuratedCollectionsSection, {
              collections: COLLECTIONS,
              allProducts: PRODUCTS,
              loading: false,
            }),
            React.createElement(CustomFramingSpotlight, null),
            React.createElement(FinalConversionSection, null)
          )
        )
      );

      assert.ok(html.includes('ART THAT FEELS LIKE HOME'));
      assert.ok(html.includes('Sets that hang together'));
      assert.ok(html.includes('Make something'));
      assert.ok(html.includes('Give your memories'));
    });
  });
});
