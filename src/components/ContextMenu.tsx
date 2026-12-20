import { ContextMenu as GrafanaContextMenu, MenuGroup as GrafanaMenuGroup, MenuItem, MenuItemProps } from '@grafana/ui';
import React from 'react';

export interface MenuGroup {
  label: string;
  items: MenuItemProps[];
}

interface Props {
  x: number;
  y: number;
  onClose: () => void;
  renderMenuItems: () => MenuGroup[];
  renderHeader: () => React.ReactNode;
}

/** Context menu with grouped items, shown when a task bar is clicked. */
export const ContextMenu = ({ x, y, onClose, renderMenuItems, renderHeader }: Props) => {
  return (
    <GrafanaContextMenu
      x={x}
      y={y}
      onClose={onClose}
      renderMenuItems={() =>
        renderMenuItems().map((group, index) => (
          <GrafanaMenuGroup key={`${group.label}${index}`} label={group.label}>
            {group.items.map((item) => (
              <MenuItem key={item.label} {...item} />
            ))}
          </GrafanaMenuGroup>
        ))
      }
      renderHeader={renderHeader}
    />
  );
};
