export default function KeysPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">API Keys</h1>
      <p className="text-gray-500 text-sm mb-4">Use your API key to authenticate requests to the PolyQuery gateway.</p>
      <div className="bg-white rounded-lg border p-6">
        <p className="text-sm text-gray-400">Your API keys are managed through the Admin Console.</p>
        <p className="text-sm text-gray-400 mt-2">Ask your workspace admin to create a key for you, or navigate to:</p>
        <p className="text-sm text-gray-600 mt-2 font-mono">Admin → Workspaces → [workspace] → + API Key</p>
      </div>
    </div>
  );
}
