type RailTree = {
  readonly key?: string;
  readonly index?: number;
  readonly routes: readonly { readonly name: string; readonly state?: RailTree }[];
};

type RailAction =
  | { type: 'POP'; target: string; payload: { count: number } }
  | { type: 'JUMP_TO'; target: string; payload: { name: string } };

/** Select the existing tab branch without rebuilding its nested screen history. */
export function railSelection(tree: RailTree, name: string): RailAction[] | undefined {
  const index = tree.index ?? tree.routes.length - 1;
  const active = tree.routes.slice(0, index + 1);
  const tabsIndex = active.map((route) => route.name).lastIndexOf('(tabs)');
  if (tabsIndex === -1) {
    const child = active[index]?.state;
    return child ? railSelection(child, name) : undefined;
  }
  const tabs = active[tabsIndex]?.state;
  const actions: RailAction[] = [];
  if (!tree.key || !tabs?.key) return undefined;
  if (tabsIndex < index) actions.push({ type: 'POP', target: tree.key, payload: { count: index - tabsIndex } });
  if (tabs.routes[tabs.index ?? 0]?.name !== name) actions.push({ type: 'JUMP_TO', target: tabs.key, payload: { name } });
  return actions;
}
