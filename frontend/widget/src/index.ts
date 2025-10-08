import { DocskanWidget } from './docskan-widget';
import { parseDataAttributes, mergeConfig, DEFAULT_CONFIG } from './config';
import type { WidgetConfig } from './config';
import './styles';

// UMD Pattern for browser compatibility
(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    // AMD
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    // CommonJS
    module.exports = factory();
  } else {
    // Browser globals
    root.Docskan = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  
  return {
    /**
     * Initialize widget programmatically
     */
    init: (options: Partial<WidgetConfig>) => {
      const config = mergeConfig(options, DEFAULT_CONFIG);
      const widget = new DocskanWidget(config);
      widget.init();
      return widget;
    },

    /**
     * Auto-initialize all widgets with data-docskan attribute
     */
    autoInit: () => {
      const elements = document.querySelectorAll('[data-docskan]');
      const widgets: DocskanWidget[] = [];

      elements.forEach((el) => {
        if (!(el instanceof HTMLElement)) return;

        const dataConfig = parseDataAttributes(el);
        const config = mergeConfig(dataConfig, DEFAULT_CONFIG);

        const widget = new DocskanWidget(config);
        widget.init();
        widgets.push(widget);
      });

      return widgets;
    },

    /**
     * Widget class for advanced usage
     */
    Widget: DocskanWidget,
  };
}));

// Auto-init on DOMContentLoaded
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (window.Docskan) {
        window.Docskan.autoInit();
      }
    });
  } else {
    // DOM already loaded
    if (window.Docskan) {
      window.Docskan.autoInit();
    }
  }
}

// TypeScript declarations for window
declare global {
  interface Window {
    Docskan: {
      init: (options: Partial<WidgetConfig>) => DocskanWidget;
      autoInit: () => DocskanWidget[];
      Widget: typeof DocskanWidget;
    };
  }
}

// Export for module usage
export { DocskanWidget };
export type { WidgetConfig };
export type { DocskanOptions, SessionData, SessionStatus, SessionStatusData } from './types';

