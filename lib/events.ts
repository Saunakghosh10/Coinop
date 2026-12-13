import { track } from "@vercel/analytics";
export type EventName =
  | "copy_npm_command"
  | "copy_usage_import_code"
  | "copy_usage_code"
  | "copy_primitive_code"
  | "copy_theme_code"
  | "copy_block_code"
  | "copy_chunk_code"
  | "enable_lift_mode"
  | "copy_chart_code"
  | "copy_chart_theme"
  | "copy_chart_data"
  | "copy_color"
  | "set_layout"
  | "open_command_menu"
  | "click_edit_page"
  | "click_registry_add_button"
  | "copy_registry_command"
  | "keyboard_shortcut_navigate";

export interface Event {
  name: EventName;
  properties?: Record<string, string | number | boolean | null>;
}

/** Types already guarantee the shape, so no runtime schema ships to the browser. */
export const trackEvent = (event: Event): void => {
  track(event.name, event.properties);
};
