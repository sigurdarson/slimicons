// Runtime shared by every icon component. This is the only hand-written
// source that ships: scripts/build.js copies it into dist/ and generates one
// tiny module per icon that calls it.
//
// Keep the syntax ES2018 or older: it is published as-is in the ESM build.

import { createElement, forwardRef } from 'react';

const PLACEHOLDER = 'currentColor';

function paint(attrs, color) {
  if (attrs.stroke !== PLACEHOLDER && attrs.fill !== PLACEHOLDER) return attrs;
  const painted = Object.assign({}, attrs);
  if (painted.stroke === PLACEHOLDER) painted.stroke = color;
  if (painted.fill === PLACEHOLDER) painted.fill = color;
  return painted;
}

/**
 * @param {string} name   Component display name, e.g. "ArrowDown".
 * @param {Array<[string, Record<string, string>]>} nodes   The icon's shapes.
 */
export default function createIcon(name, nodes) {
  const Icon = forwardRef(function (props, ref) {
    const { size, color, ...rest } = props;
    // Without a `color` the shapes keep currentColor and follow the text color.
    const children = nodes.map(([tag, attrs]) => createElement(tag, color ? paint(attrs, color) : attrs));

    return createElement(
      'svg',
      Object.assign(
        {
          ref,
          width: size || 24,
          height: size || 24,
          viewBox: '0 0 24 24',
          fill: 'none',
          xmlns: 'http://www.w3.org/2000/svg',
        },
        rest
      ),
      ...children
    );
  });

  Icon.displayName = name;
  return Icon;
}
