// The Addis tools: every product a tool site can be, or name in its "More from Addis" card.
export type ToolId = 'ava' | 'simien' | 'rixse' | 'mirab' | 'woreda' | 'kebele' | 'gelada' | 'harar' | 'p8' | 'securecore' | 'gild';

export type ToolInfo = {
  id: ToolId;
  /** Its site, without the scheme: `mirab.addisresearch.com`. */
  domain: string;
  /** One line, as the family list shows it. */
  short: string;
  /** The name as shown, when it isn't the id: `SecureCore`. */
  name?: string;
};

export const TOOLS: ToolInfo[] = [
  { id: 'ava', domain: 'heyava.ca', short: 'Your assistant, on your computer.' },
  { id: 'simien', domain: 'simien.dev', short: 'Build your own models.' },
  { id: 'rixse', domain: 'rixse.addisresearch.com', short: 'The gateway. Agents ask, you decide.' },
  { id: 'mirab', domain: 'mirab.addisresearch.com', short: 'Agents in VMs on your own machine.' },
  { id: 'woreda', domain: 'woreda.addisresearch.com', short: 'Self-hosted GitHub Actions runners.' },
  { id: 'kebele', domain: 'kebele.addisresearch.com', short: 'Container stacks over the Docker socket.' },
  { id: 'gelada', domain: 'gelada.addisresearch.com', short: 'OS sandboxes, without a container.' },
  { id: 'harar', domain: 'harar.addisresearch.com', short: 'A simple vault for your keys.' },
  { id: 'p8', domain: 'p8.addisresearch.com', short: 'PHP in pure Rust. Memory-safe.' },
  { id: 'securecore', name: 'SecureCore', domain: 'securecore.addisresearch.com', short: 'Every WordPress plugin in its own sandbox.' },
  { id: 'gild', domain: 'gild.addisresearch.com', short: 'Channels where people and agents work together.' },
];

/**
 * The "More from Addis" card on every tool site, in this order: ava first, then the projects in
 * addisresearch.com's order (Sami, 28 Nov). rixse and kebele left the list but keep their sites; gelada came back
 * in gild's place, and gild keeps its site (Sami, 5 Dec).
 */
export const FAMILY: ToolId[] = ['ava', 'p8', 'simien', 'mirab', 'woreda', 'gelada', 'harar', 'securecore'];

export function toolInfo(id: ToolId): ToolInfo {
  const info = TOOLS.find((t) => t.id === id);
  if (!info) throw new Error(`unknown tool: ${id}`);
  return info;
}

/** A tool's name as every site shows it: its display name, else its id. */
export function toolName(id: ToolId): string {
  return toolInfo(id).name ?? id;
}
