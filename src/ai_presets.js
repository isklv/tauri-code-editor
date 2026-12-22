/**
 * Metadata for the Top-5 native musl AI CLI coding assistants supported in
 * Geko's Alpine Linux (PRoot) environment on Android (ARM64) and Desktop (x86_64).
 */

export const AI_API_PROVIDERS = [
  {
    id: 'anthropic',
    label: 'Anthropic',
    envVar: 'ANTHROPIC_API_KEY',
    placeholder: 'ANTHROPIC_API_KEY (sk-ant-...)',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    envVar: 'OPENAI_API_KEY',
    placeholder: 'OPENAI_API_KEY (sk-...)',
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    envVar: 'GEMINI_API_KEY',
    placeholder: 'GEMINI_API_KEY (AIza...)',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    envVar: 'OPENROUTER_API_KEY',
    placeholder: 'OPENROUTER_API_KEY (sk-or-...)',
  },
];

export const AI_CLI_PRESETS = [
  {
    id: 'opencode',
    name: 'OpenCode',
    tabTitle: 'OpenCode',
    installTitle: 'Install OpenCode',
    command: 'opencode',
    installCommand: 'install-opencode',
    tag: 'anomalyco/opencode',
    stack: 'ARM64 musl',
    description:
      'Универсальный open-source AI-агент (MIT). 200+ провайдеров (Anthropic, OpenAI, Gemini, OpenRouter) + локальные модели, режимы Plan/Build.',
  },
  {
    id: 'codex',
    name: 'OpenAI Codex CLI',
    tabTitle: 'Codex CLI',
    installTitle: 'Install Codex',
    command: 'codex',
    installCommand: 'install-codex',
    tag: 'openai/codex',
    stack: 'Rust musl',
    description:
      'Официальный терминальный агент от OpenAI на Rust. Быстрый статический musl-бинарник, песочница, работает по OPENAI_API_KEY.',
  },
  {
    id: 'claude',
    name: 'Claude Code CLI',
    tabTitle: 'Claude Code',
    installTitle: 'Install Claude',
    command: 'claude',
    installCommand: 'install-claude',
    tag: '@anthropic-ai/claude-code',
    stack: 'ARM64 musl',
    description:
      'Флагманский терминальный агент от Anthropic. Нативный musl-бинарник, MCP, субагенты, работает по ANTHROPIC_API_KEY.',
  },
  {
    id: 'crush',
    name: 'Crush (Charm)',
    tabTitle: 'Crush',
    installTitle: 'Install Crush',
    command: 'crush',
    installCommand: 'install-crush',
    tag: 'charmbracelet/crush',
    stack: 'Go static',
    description:
      'Лёгкий и быстрый мультивендорный AI-клиент на Go с аккуратным TUI, поддержкой LSP/MCP и переключением моделей на лету.',
  },
  {
    id: 'goose',
    name: 'Goose',
    tabTitle: 'Goose',
    installTitle: 'Install Goose',
    command: 'goose session',
    installCommand: 'install-goose',
    tag: 'aaif-goose/goose',
    stack: 'Rust musl',
    description:
      'Open-source агент на Rust с акцентом на MCP-расширения и автоматизацию задач. Поддерживает облачные и локальные модели.',
  },
];

/**
 * Resolve a friendly terminal tab title for a startup preset command.
 */
export function resolveAiPresetTitle(cmd) {
  if (!cmd) return null;
  for (const preset of AI_CLI_PRESETS) {
    if (cmd === preset.command || cmd === preset.id) return preset.tabTitle;
    if (cmd === preset.installCommand) return preset.installTitle;
  }
  return null;
}
