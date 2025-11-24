'use client';

import React, { useState, useRef } from 'react';
import { SanitizeResult, Metadata } from '@/lib/sanitizer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Upload, Download, Copy, RefreshCw, FileText, Settings2, ShieldCheck, Activity, Lock, Mail, Globe, Terminal } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

interface SanitizerUIProps {
  apiEndpoint?: string;
}

export default function SanitizerUI({ apiEndpoint = '/api/sanitize' }: SanitizerUIProps) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [metadata, setMetadata] = useState<Metadata | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [options, setOptions] = useState({
    hash: false,
    report: true,
    maxLineLength: 1000,
    compressRepeats: true,
    truncateStackTraces: true,
    redactPaths: false,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSanitize = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: input, options }),
      });

      if (!res.ok) {
        throw new Error(`Error: ${res.statusText}`);
      }

      const data: SanitizeResult = await res.json();
      setOutput(data.sanitized);
      setMetadata(data.metadata);
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setInput(content);
    };
    reader.readAsText(file);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(output);
  };

  const handleDownload = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-6 md:p-12 font-sans selection:bg-primary/20">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-7xl mx-auto space-y-8"
      >
        {/* Header */}
        <header className="flex justify-between items-center border-b border-border/40 pb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <ShieldCheck className="w-8 h-8 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-primary to-blue-400 bg-clip-text text-transparent">
                Sanitize Logs
              </h1>
              <p className="text-muted-foreground text-sm">Secure your logs before sharing</p>
            </div>
          </div>
          <div className="flex gap-3">
            <Button
              onClick={handleSanitize}
              disabled={loading || !input}
              size="lg"
              className="shadow-lg shadow-primary/20 transition-all hover:scale-105"
            >
              {loading ? (
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="mr-2 h-4 w-4" />
              )}
              {loading ? 'Sanitizing...' : 'Sanitize Now'}
            </Button>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-200px)] min-h-[600px]">
          {/* Input Section */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="lg:col-span-5 flex flex-col gap-4"
          >
            <Card className="flex-1 flex flex-col border-border/50 bg-card/50 backdrop-blur-xl shadow-xl">
              <CardHeader className="pb-2">
                <div className="flex justify-between items-center">
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-muted-foreground" />
                    Input Logs
                  </CardTitle>
                  <div className="flex gap-2">
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                      <Upload className="mr-2 h-3 w-3" /> Upload
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setInput('')}>
                      Clear
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 p-0 relative group">
                <Textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Paste your sensitive logs here..."
                  className="h-full w-full resize-none border-0 focus-visible:ring-0 rounded-none bg-transparent p-6 font-mono text-sm leading-relaxed"
                />
                <div className="absolute inset-0 pointer-events-none border-2 border-primary/0 group-focus-within:border-primary/10 transition-colors rounded-lg" />
              </CardContent>
            </Card>
          </motion.div>

          {/* Settings & Stats (Middle) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-2 flex flex-col gap-4"
          >
            <Card className="border-border/50 bg-card/50 backdrop-blur-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Settings2 className="w-4 h-4" /> Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  { id: 'hash', label: 'Hash Redactions' },
                  { id: 'report', label: 'Generate Report' },
                  { id: 'compressRepeats', label: 'Compress Repeats' },
                  { id: 'truncateStackTraces', label: 'Truncate Stacks' },
                  { id: 'redactPaths', label: 'Redact Paths' },
                ].map((opt) => (
                  <label key={opt.id} className="flex items-center gap-3 cursor-pointer group">
                    <div className="relative flex items-center">
                      <input
                        type="checkbox"
                        checked={options[opt.id as keyof typeof options] as boolean}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setOptions({ ...options, [opt.id]: e.target.checked })}
                        className="peer h-4 w-4 rounded border-primary text-primary shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 appearance-none bg-background checked:bg-primary checked:border-primary transition-all"
                      />
                      <svg
                        className="absolute left-0 top-0 h-4 w-4 opacity-0 peer-checked:opacity-100 text-primary-foreground pointer-events-none transition-opacity"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                    <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">
                      {opt.label}
                    </span>
                  </label>
                ))}
              </CardContent>
            </Card>

            <AnimatePresence>
              {metadata && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <Card className="border-primary/20 bg-primary/5 backdrop-blur-xl overflow-hidden">
                    <CardHeader className="bg-primary/10 pb-3">
                      <CardTitle className="flex items-center gap-2 text-base text-primary">
                        <Activity className="w-4 h-4" /> Summary
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-3">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="flex items-center gap-2 text-muted-foreground"><Mail className="w-3 h-3" /> Emails</div>
                        <div className="font-mono text-right">{metadata.counts.emails}</div>

                        <div className="flex items-center gap-2 text-muted-foreground"><Globe className="w-3 h-3" /> IPs</div>
                        <div className="font-mono text-right">{metadata.counts.ips}</div>

                        <div className="flex items-center gap-2 text-muted-foreground"><Lock className="w-3 h-3" /> Secrets</div>
                        <div className="font-mono text-right">{metadata.counts.secrets}</div>

                        <div className="flex items-center gap-2 text-muted-foreground"><Terminal className="w-3 h-3" /> Paths</div>
                        <div className="font-mono text-right">{metadata.counts.paths}</div>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="w-full mt-2"
                        onClick={() => handleDownload(JSON.stringify(metadata, null, 2), 'report.json')}
                      >
                        <Download className="mr-2 h-3 w-3" /> Report
                      </Button>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Output Section */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="lg:col-span-5 flex flex-col gap-4"
          >
            <Card className="flex-1 flex flex-col border-border/50 bg-card/50 backdrop-blur-xl shadow-xl overflow-hidden">
              <CardHeader className="pb-2 bg-muted/30">
                <div className="flex justify-between items-center">
                  <CardTitle className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-green-500" />
                    Sanitized Output
                  </CardTitle>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={handleCopy} disabled={!output}>
                      <Copy className="mr-2 h-3 w-3" /> Copy
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleDownload(output, 'sanitized.log')} disabled={!output}>
                      <Download className="mr-2 h-3 w-3" /> Save
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 p-0 relative">
                <Textarea
                  readOnly
                  value={output}
                  placeholder="Sanitized output will appear here..."
                  className="h-full w-full resize-none border-0 focus-visible:ring-0 rounded-none bg-black/40 p-6 font-mono text-sm text-green-400 leading-relaxed"
                />
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="fixed bottom-8 right-8 bg-destructive text-destructive-foreground px-6 py-4 rounded-lg shadow-2xl flex items-center gap-3"
          >
            <Activity className="w-5 h-5" />
            {error}
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
