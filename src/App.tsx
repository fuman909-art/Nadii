import React, { useState, useEffect, useMemo } from 'react';
import { 
  Search, 
  Book as BookIcon, 
  Library, 
  Star, 
  Plus, 
  Trash2, 
  ChevronRight, 
  Loader2,
  Sparkles,
  BookOpen,
  CheckCircle2,
  Clock,
  X,
  Download,
  FileText,
  GraduationCap
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Type } from "@google/genai";
import { Book, BookStatus } from './types';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export default function App() {
  const [activeTab, setActiveTab] = useState<'library' | 'search' | 'recommendations' | 'resources'>('library');
  const [library, setLibrary] = useState<Book[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Book[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [isAdding, setIsAdding] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<Book[]>([]);
  const [isRecommending, setIsRecommending] = useState(false);

  const universityResources = [
    {
      id: 'arsi-med-001',
      title: "Gray's Anatomy for Students",
      author: "Richard Drake, A. Wayne Vogl, Adam W. M. Mitchell",
      description: "A clinically oriented, student-friendly textbook of human anatomy. It allows students to learn anatomy within the context of many different clinical scenarios.",
      thumbnail: "https://picsum.photos/seed/grays/400/600",
      fileUrl: "/resources/grays_anatomy.pdf",
      status: 'read' as BookStatus,
      rating: 5
    },
    {
      id: 'arsi-med-002',
      title: "Harrison's Principles of Internal Medicine",
      author: "J. Larry Jameson, et al.",
      description: "The most trusted clinical medicine text in the world. It provides a comprehensive overview of the pathophysiology, clinical signs, and management of diseases.",
      thumbnail: "https://picsum.photos/seed/harrisons/400/600",
      fileUrl: "/resources/harrisons_medicine.pdf",
      status: 'read' as BookStatus,
      rating: 5
    }
  ];

  useEffect(() => {
    fetchLibrary();
  }, []);

  const fetchLibrary = async () => {
    try {
      const res = await fetch('/api/books');
      const data = await res.json();
      setLibrary(data);
    } catch (error) {
      console.error('Failed to fetch library:', error);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Search for books matching: "${searchQuery}". Return a list of 5-8 books with their details.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                author: { type: Type.STRING },
                description: { type: Type.STRING },
                thumbnail: { type: Type.STRING, description: "A high quality placeholder image URL from picsum.photos if no real one is known" },
              },
              required: ["id", "title", "author", "description", "thumbnail"]
            }
          }
        }
      });

      const results = JSON.parse(response.text || '[]');
      setSearchResults(results.map((b: any) => ({ ...b, status: 'want_to_read', rating: 0 })));
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const addToLibrary = async (book: Book) => {
    setIsAdding(book.id);
    try {
      await fetch('/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(book)
      });
      await fetchLibrary();
      // Update search results to show it's added
      setSearchResults(prev => prev.map(b => b.id === book.id ? { ...b, added: true } : b));
    } catch (error) {
      console.error('Failed to add book:', error);
    } finally {
      setIsAdding(null);
    }
  };

  const updateBook = async (id: string, updates: Partial<Book>) => {
    try {
      await fetch(`/api/books/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      await fetchLibrary();
      if (selectedBook?.id === id) {
        setSelectedBook(prev => prev ? { ...prev, ...updates } : null);
      }
    } catch (error) {
      console.error('Failed to update book:', error);
    }
  };

  const removeBook = async (id: string) => {
    if (!confirm('Remove this book from your library?')) return;
    try {
      await fetch(`/api/books/${id}`, { method: 'DELETE' });
      await fetchLibrary();
      setSelectedBook(null);
    } catch (error) {
      console.error('Failed to delete book:', error);
    }
  };

  const getRecommendations = async () => {
    if (library.length === 0) return;
    setIsRecommending(true);
    try {
      const libraryContext = library.map(b => `${b.title} by ${b.author}`).join(', ');
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Based on my library: [${libraryContext}], recommend 5 new books I might like.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                author: { type: Type.STRING },
                description: { type: Type.STRING },
                thumbnail: { type: Type.STRING },
              },
              required: ["id", "title", "author", "description", "thumbnail"]
            }
          }
        }
      });
      const results = JSON.parse(response.text || '[]');
      setRecommendations(results.map((b: any) => ({ ...b, status: 'want_to_read', rating: 0 })));
    } catch (error) {
      console.error('Recommendations failed:', error);
    } finally {
      setIsRecommending(false);
    }
  };

  const filteredLibrary = useMemo(() => {
    return library.filter(b => 
      b.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
      b.author.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [library, searchQuery]);

  return (
    <div className="flex h-screen overflow-hidden font-sans">
      {/* Sidebar */}
      <aside className="w-64 border-r border-zinc-200 bg-white flex flex-col">
        <div className="p-6">
          <h1 className="text-xl font-serif font-bold tracking-tight flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-6 h-6 text-emerald-600" />
              <span>Arsi Med</span>
            </div>
            <span className="text-xs text-zinc-400 font-sans font-normal uppercase tracking-widest">University Library</span>
          </h1>
        </div>

        <nav className="flex-1 px-4 space-y-1">
          <button 
            onClick={() => setActiveTab('library')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'library' ? 'bg-emerald-50 text-emerald-700' : 'text-zinc-600 hover:bg-zinc-50'}`}
          >
            <Library className="w-4 h-4" />
            Personal Shelf
          </button>
          <button 
            onClick={() => setActiveTab('resources')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'resources' ? 'bg-emerald-50 text-emerald-700' : 'text-zinc-600 hover:bg-zinc-50'}`}
          >
            <FileText className="w-4 h-4" />
            Arsi Resources
          </button>
          <button 
            onClick={() => setActiveTab('search')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'search' ? 'bg-emerald-50 text-emerald-700' : 'text-zinc-600 hover:bg-zinc-50'}`}
          >
            <Search className="w-4 h-4" />
            Global Search
          </button>
          <button 
            onClick={() => {
              setActiveTab('recommendations');
              if (recommendations.length === 0) getRecommendations();
            }}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'recommendations' ? 'bg-emerald-50 text-emerald-700' : 'text-zinc-600 hover:bg-zinc-50'}`}
          >
            <Sparkles className="w-4 h-4" />
            AI Study Guide
          </button>
        </nav>

        <div className="p-4 border-t border-zinc-100">
          <div className="bg-zinc-50 rounded-xl p-4">
            <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Library Stats</p>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-zinc-600">Total Books</span>
                <span className="font-mono font-medium">{library.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-zinc-600">Read</span>
                <span className="font-mono font-medium">{library.filter(b => b.status === 'read').length}</span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col bg-[#FDFCFB] overflow-hidden">
        {/* Header */}
        <header className="h-16 border-b border-zinc-200 bg-white/80 backdrop-blur-md px-8 flex items-center justify-between z-10">
          <div className="flex-1 max-w-xl">
            {activeTab === 'library' ? (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input 
                  type="text" 
                  placeholder="Search your collection..."
                  className="w-full pl-10 pr-4 py-2 bg-zinc-100 border-none rounded-full text-sm focus:ring-2 focus:ring-emerald-500 transition-all"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            ) : (
              <h2 className="text-lg font-medium text-zinc-800 capitalize">{activeTab}</h2>
            )}
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-8">
          <AnimatePresence mode="wait">
            {activeTab === 'library' && (
              <motion.div 
                key="library"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                {library.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="w-16 h-16 bg-zinc-100 rounded-full flex items-center justify-center mb-4">
                      <Library className="w-8 h-8 text-zinc-300" />
                    </div>
                    <h3 className="text-xl font-serif font-semibold text-zinc-800">Your library is empty</h3>
                    <p className="text-zinc-500 mt-2 max-w-xs">Start adding books to your collection by searching for them in the Discover tab.</p>
                    <button 
                      onClick={() => setActiveTab('search')}
                      className="mt-6 px-6 py-2 bg-emerald-600 text-white rounded-full font-medium hover:bg-emerald-700 transition-colors"
                    >
                      Find Books
                    </button>
                  </div>
                ) : (
                  <div className="book-grid">
                    {filteredLibrary.map((book) => (
                      <BookItem 
                        key={book.id} 
                        book={book} 
                        onClick={() => setSelectedBook(book)} 
                      />
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'resources' && (
              <motion.div 
                key="resources"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                <div>
                  <h3 className="text-2xl font-serif font-bold text-zinc-800">University Textbooks</h3>
                  <p className="text-zinc-500">Core medical resources available for offline access.</p>
                </div>
                <div className="book-grid">
                  {universityResources.map((book) => (
                    <BookItem 
                      key={book.id} 
                      book={book as Book} 
                      onClick={() => setSelectedBook(book as Book)} 
                    />
                  ))}
                </div>
              </motion.div>
            )}

            {activeTab === 'search' && (
              <motion.div 
                key="search"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                <form onSubmit={handleSearch} className="max-w-2xl mx-auto">
                  <div className="relative group">
                    <input 
                      type="text" 
                      placeholder="Search for any book, author, or genre..."
                      className="w-full pl-6 pr-16 py-4 bg-white border border-zinc-200 rounded-2xl shadow-sm focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all text-lg"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    <button 
                      type="submit"
                      disabled={isSearching}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                    >
                      {isSearching ? <Loader2 className="w-6 h-6 animate-spin" /> : <Search className="w-6 h-6" />}
                    </button>
                  </div>
                </form>

                {searchResults.length > 0 && (
                  <div className="book-grid">
                    {searchResults.map((book) => (
                      <BookItem 
                        key={book.id} 
                        book={book} 
                        isSearch
                        isAdding={isAdding === book.id}
                        onAdd={() => addToLibrary(book)}
                        onClick={() => setSelectedBook(book)}
                      />
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'recommendations' && (
              <motion.div 
                key="recommendations"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-2xl font-serif font-bold text-zinc-800">Curated for You</h3>
                    <p className="text-zinc-500">AI-powered suggestions based on your reading habits.</p>
                  </div>
                  <button 
                    onClick={getRecommendations}
                    disabled={isRecommending}
                    className="flex items-center gap-2 px-4 py-2 text-emerald-600 font-medium hover:bg-emerald-50 rounded-lg transition-colors"
                  >
                    <Sparkles className="w-4 h-4" />
                    Refresh
                  </button>
                </div>

                {isRecommending ? (
                  <div className="flex flex-col items-center justify-center py-20">
                    <Loader2 className="w-10 h-10 text-emerald-600 animate-spin mb-4" />
                    <p className="text-zinc-500 animate-pulse">Analyzing your library...</p>
                  </div>
                ) : recommendations.length > 0 ? (
                  <div className="book-grid">
                    {recommendations.map((book) => (
                      <BookItem 
                        key={book.id} 
                        book={book} 
                        isSearch
                        isAdding={isAdding === book.id}
                        onAdd={() => addToLibrary(book)}
                        onClick={() => setSelectedBook(book)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-20 bg-zinc-50 rounded-3xl border border-dashed border-zinc-200">
                    <Sparkles className="w-12 h-12 text-zinc-300 mx-auto mb-4" />
                    <p className="text-zinc-500">Add some books to your library to get personalized recommendations.</p>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Book Detail Modal */}
      <AnimatePresence>
        {selectedBook && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedBook(null)}
              className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row max-h-[90vh]"
            >
              <button 
                onClick={() => setSelectedBook(null)}
                className="absolute top-4 right-4 p-2 bg-white/80 backdrop-blur rounded-full hover:bg-zinc-100 z-10"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-full md:w-1/3 bg-zinc-100 p-8 flex items-center justify-center">
                <img 
                  src={selectedBook.thumbnail || `https://picsum.photos/seed/${selectedBook.id}/400/600`} 
                  alt={selectedBook.title}
                  className="w-full max-w-[240px] aspect-[2/3] object-cover rounded-lg shadow-xl"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="flex-1 p-8 md:p-12 overflow-y-auto">
                <div className="space-y-6">
                  <div>
                    <h2 className="text-3xl font-serif font-bold text-zinc-900 leading-tight">{selectedBook.title}</h2>
                    <p className="text-xl text-zinc-500 mt-2">by {selectedBook.author}</p>
                  </div>

                  <div className="flex flex-wrap gap-4">
                    {(selectedBook as any).fileUrl ? (
                      <a 
                        href={(selectedBook as any).fileUrl} 
                        download 
                        className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold text-lg hover:bg-emerald-700 transition-all flex items-center justify-center gap-2"
                      >
                        <Download className="w-6 h-6" />
                        Download Resource
                      </a>
                    ) : library.some(b => b.id === selectedBook.id) ? (
                      <>
                        <div className="flex-1 min-w-[200px]">
                          <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Status</label>
                          <div className="flex gap-2">
                            {(['want_to_read', 'currently_reading', 'read'] as BookStatus[]).map((status) => (
                              <button
                                key={status}
                                onClick={() => updateBook(selectedBook.id, { status })}
                                className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium border transition-all ${
                                  selectedBook.status === status 
                                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-600/20' 
                                    : 'bg-white border-zinc-200 text-zinc-600 hover:border-emerald-500'
                                }`}
                              >
                                {status.replace(/_/g, ' ')}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="w-full sm:w-auto">
                          <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">Rating</label>
                          <div className="flex gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                onClick={() => updateBook(selectedBook.id, { rating: star })}
                                className="p-1 transition-transform hover:scale-110"
                              >
                                <Star 
                                  className={`w-6 h-6 ${star <= selectedBook.rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-200'}`} 
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                      </>
                    ) : (
                      <button 
                        onClick={() => addToLibrary(selectedBook)}
                        disabled={isAdding === selectedBook.id}
                        className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold text-lg hover:bg-emerald-700 transition-all flex items-center justify-center gap-2"
                      >
                        {isAdding === selectedBook.id ? <Loader2 className="w-6 h-6 animate-spin" /> : <Plus className="w-6 h-6" />}
                        Add to Library
                      </button>
                    )}
                  </div>

                  <div className="prose prose-zinc max-w-none">
                    <h4 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-2">About this book</h4>
                    <p className="text-zinc-600 leading-relaxed">{selectedBook.description}</p>
                  </div>

                  {library.some(b => b.id === selectedBook.id) && (
                    <div className="pt-8 border-t border-zinc-100 flex justify-between items-center">
                      <span className="text-xs text-zinc-400">Added on {new Date(selectedBook.added_at || '').toLocaleDateString()}</span>
                      <button 
                        onClick={() => removeBook(selectedBook.id)}
                        className="flex items-center gap-2 text-red-500 hover:text-red-600 text-sm font-medium"
                      >
                        <Trash2 className="w-4 h-4" />
                        Remove from Library
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface BookItemProps {
  key?: React.Key;
  book: Book & { added?: boolean };
  onClick: () => void;
  isSearch?: boolean;
  onAdd?: () => void;
  isAdding?: boolean;
}

function BookItem({ 
  book, 
  onClick, 
  isSearch = false, 
  onAdd, 
  isAdding = false 
}: BookItemProps) {
  const statusIcon = {
    want_to_read: <Clock className="w-3 h-3" />,
    currently_reading: <BookOpen className="w-3 h-3" />,
    read: <CheckCircle2 className="w-3 h-3" />
  };

  const statusColor = {
    want_to_read: 'bg-amber-100 text-amber-700',
    currently_reading: 'bg-blue-100 text-blue-700',
    read: 'bg-emerald-100 text-emerald-700'
  };

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ y: -4 }}
      className="group relative flex flex-col"
    >
      <div 
        onClick={onClick}
        className="relative aspect-[2/3] overflow-hidden rounded-xl bg-zinc-100 shadow-sm transition-all group-hover:shadow-xl cursor-pointer"
      >
        <img 
          src={book.thumbnail || `https://picsum.photos/seed/${book.id}/400/600`} 
          alt={book.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-4">
          <button className="w-full py-2 bg-white/20 backdrop-blur-md text-white rounded-lg text-sm font-medium border border-white/30">
            View Details
          </button>
        </div>

        {!isSearch && (
          <div className={`absolute top-2 right-2 px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-tighter flex items-center gap-1 shadow-sm ${statusColor[book.status]}`}>
            {statusIcon[book.status]}
            {book.status.replace(/_/g, ' ')}
          </div>
        )}
      </div>

      <div className="mt-4 space-y-1">
        <h4 className="font-serif font-bold text-zinc-900 line-clamp-1 group-hover:text-emerald-700 transition-colors">{book.title}</h4>
        <p className="text-sm text-zinc-500 line-clamp-1">{book.author}</p>
        
        {!isSearch && book.rating > 0 && (
          <div className="flex gap-0.5 mt-1">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className={`w-3 h-3 ${i < book.rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-200'}`} />
            ))}
          </div>
        )}

        {isSearch && (
          <button 
            onClick={(e) => {
              e.stopPropagation();
              if (!book.added) onAdd?.();
            }}
            disabled={isAdding || book.added}
            className={`mt-2 w-full py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 ${
              book.added 
                ? 'bg-zinc-100 text-zinc-400' 
                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            {isAdding ? <Loader2 className="w-3 h-3 animate-spin" /> : book.added ? <CheckCircle2 className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
            {book.added ? 'In Library' : 'Add to Library'}
          </button>
        )}
      </div>
    </motion.div>
  );
}
