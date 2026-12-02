# slimicons

Slim icons is a free &amp; open source icon library by [Gunnar](https://twitter.com/GSigurdarson). Browse the full set at [slimicons.com](https://slimicons.com).

## Installation

```bash
npm install slimicons
```

The React components need `react` 16.8 or newer, which your project already provides.

## Usage

Import the icons you need and use them like any other React component. Unused icons are tree-shaken out of your bundle.

```jsx
import { ArrowDown } from 'slimicons';

const App = () => (
  <div>
    <h1>Hello, world!</h1>
    <ArrowDown />
  </div>
);

export default App;
```

### Customizing icons

| Prop    | Default          | Description                                           |
| ------- | ---------------- | ----------------------------------------------------- |
| `size`  | `24`             | Width and height, in pixels or any CSS length.        |
| `color` | `"currentColor"` | Icon color. By default it follows the text around it. |

```jsx
<ArrowDown size={48} color='#FF0000' />
```

Every other prop, including `ref`, is passed to the underlying `<svg>` element, so you can add a class, event handlers or accessibility attributes:

```jsx
<ArrowDown className='custom-class' data-test-id='arrow-icon' aria-hidden />
```

### TypeScript

Type definitions are included. `IconProps` and `Icon` are exported for typing your own wrappers:

```tsx
import { ArrowDown, type Icon, type IconProps } from 'slimicons';

const Button = ({ icon: IconComponent }: { icon: Icon }) => <IconComponent size={16} />;
```

## Without React

The raw SVG files ship in the package too:

```js
import arrowDown from 'slimicons/icons/arrow-down.svg';
```

Or go to [slimicons.com](https://slimicons.com) and copy an icon into your design tool or straight into your HTML:

```html
<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M5 12H19" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M5 8H19" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M5 16H19" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
</svg>
```

## Contributing

The SVG files in `icons/` are the source of truth; the components are generated from them.

```bash
npm ci
# add or replace SVGs in icons/ (raw Figma or Sketch exports are fine)
npm run optimize   # clean them up into the canonical format
# give each new icon tags and aliases in icons.json
npm run preview    # writes dist/preview.html so you can look at them
npm run check      # validate, build and test: the same thing CI runs
```

Icons live on a 24×24 grid, use a single color, and are drawn with 1.5px strokes. [AGENTS.md](AGENTS.md) has the full conventions for naming, format and releases, for people and coding agents alike.

## License

The icon set is under MIT license.
