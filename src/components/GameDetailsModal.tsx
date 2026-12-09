/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, ExternalLink, Plus, Edit2, Trash2, Save, 
  Sparkles, Calendar, BadgeEuro, SlidersHorizontal, Info, Check 
} from 'lucide-react';
import { Game } from '../data/gamesData';
import { 
  supabase, InfoCard, getCustomPriceHistory, saveCustomPricePoint,
  deleteCustomPricePoint, updateCustomPricePoint
} from '../lib/supabaseSim';
import { getMemoryCustomPrices } from '../lib/indexedDbStorage';
import { PriceChart } from './PriceChart';
import { GameMetadata } from './GameMetadata';

interface GameDetailsModalProps {
  game: Game | null;
  currentUserId: string | null;
  isOpen: boolean;
  onClose: () => void;
  language: 'pt' | 'en';
  onUpdateGame?: (updatedGame: Game) => void;
}

const OVERLAY_COLORS = ['#f43f5e', '#0ea5e9', '#eab308', '#a855f7'];

export const GameDetailsModal: React.FC<GameDetailsModalProps> = ({
  game,
  currentUserId,
  isOpen,
  onClose,
  language,
  onUpdateGame
}) => {
  const [cards, setCards] = useState<InfoCard[]>([]);
  const [comparisonGame, setComparisonGame] = useState<Game | null>(null);
  
  // Game Image States
  const [isEditingImage, setIsEditingImage] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setImageUrlInput(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveImage = () => {
    if (!game || !onUpdateGame) return;
    onUpdateGame({
      ...game,
      image: imageUrlInput.trim() || null
    });
    setIsEditingImage(false);
  };
  
  // Card Editor States
  const [isAddingCard, setIsAddingCard] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [cardTitle, setCardTitle] = useState('');
  const [cardContent, setCardContent] = useState('');

  // Price Logger States
  const [isAddingPrice, setIsAddingPrice] = useState(false);
  const [newPriceDate, setNewPriceDate] = useState('2026-06-15');
  const [newPriceValue, setNewPriceValue] = useState('');
  const [priceTrigger, setPriceTrigger] = useState(0);

  const t = {
    pt: {
      close: 'Fechar',
      linkStore: 'Ver na Loja',
      price: 'Preço Atual',
      free: 'Grátis',
      noPrice: 'Sem preço',
      soon: 'Em Breve',
      historyTitle: 'Evolução de Preço',
      addPriceRecord: 'Registrar Preço',
      priceDate: 'Data do Registro',
      priceVal: 'Preço em Euros (€)',
      submitPrice: 'Adicionar Registro',
      cardsHeading: 'Cards de Informações do Jogo',
      addCardBtn: 'Adicionar Card',
      cardTitleLabel: 'Título do Card',
      cardContentLabel: 'Conteúdo do Card',
      save: 'Salvar',
      edit: 'Editar',
      delete: 'Excluir',
      noCards: 'Nenhum card de informação registrado ainda.',
      compareWith: 'Comparar com outro jogo:',
      selectDefault: 'Nenhum jogo selecionado',
      authNotice: 'Faça o login para adicionar ou gerenciar cards de informação e preços.',
      placeholderTitle: 'Ex: Dica de Gameplay, Review...',
      placeholderContent: 'Ex: Escreva os detalhes aqui...',
      cardDeletedMsg: 'Card excluído com sucesso!'
    },
    en: {
      close: 'Close',
      linkStore: 'View Store',
      price: 'Current Price',
      free: 'Free',
      noPrice: 'No price',
      soon: 'Coming Soon',
      historyTitle: 'Price Evolution Timeline',
      addPriceRecord: 'Log Price Change',
      priceDate: 'Date of Record',
      priceVal: 'Price in Euros (€)',
      submitPrice: 'Submit Log',
      cardsHeading: 'Game Information Cards',
      addCardBtn: 'Add Information Card',
      cardTitleLabel: 'Card Title',
      cardContentLabel: 'Card Content',
      save: 'Save',
      edit: 'Edit',
      delete: 'Delete',
      noCards: 'No informational cards registered yet.',
      compareWith: 'Compare with another game:',
      selectDefault: 'Select game to compare',
      authNotice: 'Sign in to add or manage informational cards and prices.',
      placeholderTitle: 'Ex: Gameplay tip, Review...',
      placeholderContent: 'Ex: Write details here...',
      cardDeletedMsg: 'Card deleted successfully!'
    }
  }[language];

  // Fetch cards whenever game changes
  const fetchCards = async () => {
    if (!game) return;
    const { data } = await supabase
      .from('cards')
      .select('*')
      .eq('gameId', game.id);
    if (data) {
      setCards(data);
    }
  };

  useEffect(() => {
    fetchCards();
    setComparisonGame(null);
    setIsAddingCard(false);
    setEditingCardId(null);
    setIsAddingPrice(false);
    setImageUrlInput(game?.image || '');
    setIsEditingImage(false);
  }, [game]);

  // Compile line charts (includes overlays if specified) - placed here to avoid Rules of Hooks violation
  const currentPriceHistory = React.useMemo(() => {
    if (!game) return [];
    return getCustomPriceHistory(game.id, game.price);
  }, [game?.id, game?.price, priceTrigger]);

  const chartHistories = React.useMemo(() => {
    if (!game) return [];
    const list = [
      {
        gameName: game.name,
        points: currentPriceHistory,
        color: '#38bdf8' // sky
      }
    ];

    if (comparisonGame) {
      const compHistory = getCustomPriceHistory(comparisonGame.id, comparisonGame.price);
      list.push({
        gameName: comparisonGame.name,
        points: compHistory,
        color: '#ef4444' // rose
      });
    }
    return list;
  }, [game?.id, game?.name, game?.price, currentPriceHistory, comparisonGame, priceTrigger]);

  if (!game) return null;

  const handleEditPricePoint = (date: string, newPrice: number) => {
    if (!game) return;
    updateCustomPricePoint(game.id, date, newPrice);
    setPriceTrigger(prev => prev + 1);

    if (onUpdateGame) {
      const history = getCustomPriceHistory(game.id, null);
      const latestPoint = history[history.length - 1];
      const finalPriceStr = latestPoint ? `${latestPoint.price.toFixed(2).replace('.', ',')} €` : null;
      onUpdateGame({
        ...game,
        price: finalPriceStr
      });
    }
  };

  const handleDeletePricePoint = (date: string) => {
    if (!game) return;
    deleteCustomPricePoint(game.id, date);
    setPriceTrigger(prev => prev + 1);

    if (onUpdateGame) {
      const history = getCustomPriceHistory(game.id, null);
      const latestPoint = history[history.length - 1];
      const finalPriceStr = latestPoint ? `${latestPoint.price.toFixed(2).replace('.', ',')} €` : null;
      onUpdateGame({
        ...game,
        price: finalPriceStr
      });
    }
  };

  // Handle Card Operations
  const handleSaveCard = async () => {
    if (!cardTitle || !cardContent || !currentUserId) return;

    if (editingCardId) {
      // Update
      const { data } = await supabase
        .from('cards')
        .update({ title: cardTitle, content: cardContent })
        .eq('id', editingCardId);
      
      setCards(cards.map(c => c.id === editingCardId ? { ...c, title: cardTitle, content: cardContent } : c));
      setEditingCardId(null);
    } else {
      // Insert
      const newCard = {
        gameId: game.id,
        title: cardTitle,
        content: cardContent
      };
      const { data } = await supabase.from('cards').insert(newCard);
      if (data) {
        setCards([...cards, data[0] as InfoCard]);
      }
      setIsAddingCard(false);
    }

    setCardTitle('');
    setCardContent('');
  };

  const handleEditCardClick = (card: InfoCard) => {
    setEditingCardId(card.id);
    setCardTitle(card.title);
    setCardContent(card.content);
    setIsAddingCard(true);
  };

  const handleDeleteCard = async (id: string) => {
    await supabase.from('cards').delete().eq('id', id);
    setCards(cards.filter(c => c.id !== id));
  };

  // Handle Price Changes Logging
  const handleLogPrice = () => {
    const val = parseFloat(newPriceValue);
    if (isNaN(val) || !newPriceDate) return;

    saveCustomPricePoint(game.id, val, newPriceDate);
    setPriceTrigger(prev => prev + 1);
    
    if (onUpdateGame) {
      const priceStr = `${val.toFixed(2).replace('.', ',')} €`;
      const history = getCustomPriceHistory(game.id, priceStr);
      const latestPoint = history[history.length - 1];
      const finalPriceStr = latestPoint ? `${latestPoint.price.toFixed(2).replace('.', ',')} €` : priceStr;
      
      onUpdateGame({
        ...game,
        price: finalPriceStr
      });
    }

    setIsAddingPrice(false);
    setNewPriceValue('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop blur clickaway */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
          />

          {/* Sliding sheet */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 220 }}
            className="relative w-full max-w-2xl h-full bg-slate-950 border-l border-slate-800/80 shadow-2xl flex flex-col z-10"
          >
            {/* Header section */}
            <div className="p-5 border-b border-slate-800/80 bg-slate-900/40 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-display font-bold text-lg text-white truncate pr-4">
                  {game.name.replace('SOON\n', '').replace('SOON', '')}
                </h2>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-xs text-slate-500">ID: {game.id}</span>
                  <span className="text-xs text-sky-400 font-semibold">
                    {(() => {
                      const customPrices = getMemoryCustomPrices();
                      const isImported = !!customPrices[game.id] && customPrices[game.id].length > 0;
                      return isImported ? (game.price || t.free) : t.noPrice;
                    })()}
                  </span>
                </div>
              </div>

              {/* Close button */}
              <button
                onClick={onClose}
                className="p-2.5 rounded-xl bg-slate-800/40 text-slate-400 hover:text-white hover:bg-slate-850 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable details wrapper */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              
              {/* Cover Image Section */}
              <div className="relative rounded-2xl overflow-hidden group bg-slate-950 border border-slate-800 flex flex-col min-h-48 md:min-h-56 max-h-64 justify-center items-center">
                {game.image ? (
                  <img 
                    src={game.image} 
                    alt={game.name} 
                    className="w-full h-full object-cover absolute inset-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-b from-slate-900 to-slate-950 flex flex-col items-center justify-center text-slate-500">
                    <Sparkles className="w-12 h-12 stroke-[1] text-slate-700 mb-2" />
                    <span className="text-xs text-slate-400 font-medium font-sans">{language === 'pt' ? 'Sem imagem de capa' : 'No cover image set'}</span>
                  </div>
                )}
                
                {/* Image Edit Trigger */}
                {currentUserId && onUpdateGame && (
                  <div className="absolute bottom-3 right-3 z-10">
                    <button
                      onClick={() => setIsEditingImage(!isEditingImage)}
                      className="py-1.5 px-3 rounded-lg bg-slate-900/90 hover:bg-sky-500 hover:text-slate-950 text-slate-300 border border-slate-750/55 font-semibold text-xs flex items-center gap-1.5 shadow-lg backdrop-blur-sm cursor-pointer transition-all"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      {language === 'pt' ? 'Editar Capa' : 'Edit Cover'}
                    </button>
                  </div>
                )}
              </div>

              {/* Cover Image Inline Editing Form */}
              <AnimatePresence>
                {isEditingImage && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-3 overflow-hidden"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold font-mono tracking-wide text-slate-300 uppercase">
                        {language === 'pt' ? 'Editar Capa do Jogo' : 'Edit Game Cover'}
                      </h4>
                      <button 
                        onClick={() => setIsEditingImage(false)} 
                        className="text-slate-500 hover:text-slate-300 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-semibold text-slate-400 font-mono tracking-wide block">
                          {language === 'pt' ? 'URL da Imagem' : 'Image URL'}
                        </label>
                        <input
                          type="text"
                          placeholder="https://example.com/image.jpg"
                          value={imageUrlInput}
                          onChange={(e) => setImageUrlInput(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-850 text-slate-100 p-2 rounded-lg text-xs focus:outline-none focus:border-sky-500"
                        />
                      </div>

                      <div className="relative border border-dashed border-slate-800 hover:border-sky-500/30 hover:bg-slate-950/20 transition-all rounded-lg p-4 flex flex-col items-center justify-center text-center cursor-pointer group">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageFileChange}
                          className="hidden"
                          id="cover-file-input"
                        />
                        <label htmlFor="cover-file-input" className="cursor-pointer flex flex-col items-center justify-center w-full">
                          <Plus className="w-5 h-5 text-slate-500 group-hover:text-sky-400 transition-colors mb-1" />
                          <span className="text-xs text-slate-400 font-medium">
                            {language === 'pt' ? 'Escolher ficheiro de imagem local' : 'Choose local image file'}
                          </span>
                        </label>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={handleSaveImage}
                          className="flex-1 py-2 px-3 bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {language === 'pt' ? 'Salvar Imagem' : 'Save Image'}
                        </button>
                        <button
                          onClick={() => {
                            setImageUrlInput('');
                            if (game && onUpdateGame) {
                              onUpdateGame({ ...game, image: null });
                            }
                            setIsEditingImage(false);
                          }}
                          className="py-2 px-3 bg-slate-800 hover:bg-rose-500/10 text-slate-400 hover:text-rose-400 border border-slate-750/50 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {language === 'pt' ? 'Limpar' : 'Clear'}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Analytics & Comparative Graph */}
              <GameMetadata game={game} language={language} />

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-display font-semibold text-sm text-slate-300">
                    {t.historyTitle}
                  </h3>

                  {/* Add Price Log Button */}
                  {currentUserId && (
                    <button
                      onClick={() => setIsAddingPrice(!isAddingPrice)}
                      className="text-xs font-semibold py-1.5 px-3 bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t.addPriceRecord}
                    </button>
                  )}
                </div>

                {/* Price logging inline form */}
                <AnimatePresence>
                  {isAddingPrice && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-3"
                    >
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-semibold text-slate-400 font-mono tracking-wide">
                            {t.priceDate}
                          </label>
                          <input
                            type="date"
                            value={newPriceDate}
                            onChange={(e) => setNewPriceDate(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-850 text-slate-100 p-2 rounded-lg text-xs focus:outline-none focus:border-sky-500"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-semibold text-slate-400 font-mono tracking-wide">
                            {t.priceVal}
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            placeholder="e.g. 19.99"
                            value={newPriceValue}
                            onChange={(e) => setNewPriceValue(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-850 text-slate-100 p-2 rounded-lg text-xs focus:outline-none focus:border-sky-500"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleLogPrice}
                          className="text-xs font-semibold py-1.5 px-4 bg-sky-500 text-slate-950 rounded-lg cursor-pointer"
                        >
                          {t.submitPrice}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Main chart rendering */}
                <PriceChart histories={chartHistories} height={260} language={language} />

                {/* Price Records List (Edit / Remove) */}
                <div className="bg-slate-900/40 border border-slate-850/70 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold font-mono tracking-wide text-slate-400 uppercase">
                      {language === 'pt' ? 'Gerir Pontos do Gráfico (Histórico)' : 'Manage Chart Points (History)'}
                    </h4>
                    <span className="text-[10px] bg-slate-800 text-slate-300 font-mono px-2 py-0.5 rounded-full">
                      {currentPriceHistory.length} {language === 'pt' ? 'registos' : 'records'}
                    </span>
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-2 pr-1 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
                    {currentPriceHistory.length === 0 ? (
                      <div className="text-center py-4 text-xs text-slate-500 italic">
                        {language === 'pt' ? 'Nenhum registo de preço encontrado.' : 'No price records found.'}
                      </div>
                    ) : (
                      [...currentPriceHistory].reverse().map((point, idx) => (
                        <PriceHistoryRow 
                          key={`${point.date}-${idx}`}
                          point={point}
                          language={language}
                          onUpdate={(newPrice) => handleEditPricePoint(point.date, newPrice)}
                          onDelete={() => handleDeletePricePoint(point.date)}
                        />
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Comparative picker */}
              <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-850 flex flex-col md:flex-row md:items-center gap-4 justify-between">
                <label className="text-xs font-semibold text-slate-400">
                  {t.compareWith}
                </label>
                <select
                  value={comparisonGame?.id || ''}
                  onChange={(e) => {
                    const gameId = e.target.value;
                    if (gameId === '') {
                      setComparisonGame(null);
                    } else {
                      import('../data/gamesData').then(({ GAMES_DATA }) => {
                        const match = GAMES_DATA.find(g => g.id === gameId);
                        if (match) setComparisonGame(match);
                      });
                    }
                  }}
                  className="bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                >
                  <option value="">{t.selectDefault}</option>
                  <option value="1456460669">Baldur's Gate 3</option>
                  <option value="2093619782">Cyberpunk 2077</option>
                  <option value="1207665503">Terraria</option>
                  <option value="1111605612">Laika: Aged Through Blood</option>
                </select>
              </div>

              {/* Informational Cards Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-display font-semibold text-sm text-slate-300">
                    {t.cardsHeading}
                  </h3>

                  {currentUserId && (
                    <button
                      onClick={() => {
                        setEditingCardId(null);
                        setCardTitle('');
                        setCardContent('');
                        setIsAddingCard(!isAddingCard);
                      }}
                      className="text-xs font-semibold py-1.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700/60"
                    >
                      <Plus className="w-3.5 h-3.5 text-sky-400" />
                      {t.addCardBtn}
                    </button>
                  )}
                </div>

                {/* Unauthenticated message */}
                {!currentUserId && (
                  <div className="p-3 bg-slate-900/60 border border-slate-850 rounded-xl text-xs text-slate-400 flex items-center gap-2">
                    <Info className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>{t.authNotice}</span>
                  </div>
                )}

                {/* Card input inline form */}
                <AnimatePresence>
                  {isAddingCard && currentUserId && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-4 relative"
                    >
                      <button
                        onClick={() => setIsAddingCard(false)}
                        className="absolute top-3 right-3 text-slate-500 hover:text-slate-300 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <div className="space-y-3">
                        <div>
                          <label className="text-[10px] font-semibold text-slate-400 font-mono tracking-wide block mb-1">
                            {t.cardTitleLabel}
                          </label>
                          <input
                            type="text"
                            placeholder={t.placeholderTitle}
                            value={cardTitle}
                            onChange={(e) => setCardTitle(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-850 text-slate-100 p-2.5 rounded-lg text-xs focus:outline-none focus:border-sky-500"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-semibold text-slate-400 font-mono tracking-wide block mb-1">
                            {t.cardContentLabel}
                          </label>
                          <textarea
                            rows={3}
                            placeholder={t.placeholderContent}
                            value={cardContent}
                            onChange={(e) => setCardContent(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-850 text-slate-100 p-2.5 rounded-lg text-xs focus:outline-none focus:border-sky-500 resize-none"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleSaveCard}
                          className="text-xs font-semibold py-1.5 px-4 bg-sky-500 text-slate-950 rounded-lg flex items-center gap-1.5 cursor-pointer hover:shadow-lg hover:shadow-sky-500/10"
                        >
                          <Save className="w-4 h-4" />
                          {t.save}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Cards Deck */}
                <div className="grid grid-cols-1 gap-4">
                  {cards.length === 0 ? (
                    <div className="text-center py-8 text-slate-500 text-xs">
                      {t.noCards}
                    </div>
                  ) : (
                    cards.map((card, index) => (
                      <div
                        key={card.id}
                        className="bg-slate-900 border border-slate-800 rounded-xl p-4 relative group"
                      >
                        {/* Control buttons overlay for logged-in user */}
                        {currentUserId && (
                          <div className="absolute top-3 right-3 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                            <button
                              onClick={() => handleEditCardClick(card)}
                              className="p-1.5 rounded bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                              title={t.edit}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteCard(card.id)}
                              className="p-1.5 rounded bg-slate-950 hover:bg-rose-500/10 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                              title={t.delete}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: OVERLAY_COLORS[index % OVERLAY_COLORS.length] }}
                          />
                          <h4 className="font-semibold text-slate-100 text-sm">{card.title}</h4>
                        </div>
                        <p className="text-xs text-slate-400 mt-2 leading-relaxed whitespace-pre-line pr-10">
                          {card.content}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>

            {/* Bottom panel */}
            <div className="p-4 border-t border-slate-800/80 bg-slate-900/20 flex items-center justify-end gap-3">
              <a
                href={game.link}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                {t.linkStore}
              </a>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

const PriceHistoryRow: React.FC<{
  point: { date: string; price: number };
  language: 'pt' | 'en';
  onUpdate: (newPrice: number) => void;
  onDelete: () => void;
}> = ({ point, language, onUpdate, onDelete }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [editValue, setEditValue] = useState(point.price.toString());

  useEffect(() => {
    setEditValue(point.price.toString());
  }, [point.price]);

  const handleSave = () => {
    const parsed = parseFloat(editValue);
    if (!isNaN(parsed) && parsed >= 0) {
      onUpdate(parsed);
      setIsEditing(false);
    }
  };

  const formattedDate = (() => {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(point.date)
      ? (() => {
          const [y, m, day] = point.date.split('-').map(Number);
          return new Date(y, m - 1, day);
        })()
      : new Date(point.date);
    return d.toLocaleDateString(language === 'pt' ? 'pt-PT' : 'en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  })();

  return (
    <div className="flex items-center justify-between bg-slate-950/40 hover:bg-slate-950/75 border border-slate-850/60 p-2.5 rounded-lg transition-colors gap-4">
      <div className="flex items-center gap-2">
        <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        <span className="text-xs text-slate-300 font-medium">{formattedDate}</span>
      </div>

      <div className="flex items-center gap-2">
        {isEditing ? (
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              step="0.01"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              className="w-20 bg-slate-900 border border-slate-700 text-slate-100 px-2 py-1 rounded text-xs focus:outline-none focus:border-sky-500 text-right"
              autoFocus
            />
            <button
              onClick={handleSave}
              className="p-1 rounded bg-sky-500 text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
              title={language === 'pt' ? 'Salvar' : 'Save'}
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setEditValue(point.price.toString());
                setIsEditing(false);
              }}
              className="p-1 rounded bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
              title={language === 'pt' ? 'Cancelar' : 'Cancel'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : isConfirmingDelete ? (
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-rose-400 font-medium">
              {language === 'pt' ? 'Remover?' : 'Delete?'}
            </span>
            <button
              onClick={() => {
                onDelete();
                setIsConfirmingDelete(false);
              }}
              className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500 text-white hover:bg-rose-600 cursor-pointer"
            >
              {language === 'pt' ? 'Sim' : 'Yes'}
            </button>
            <button
              onClick={() => setIsConfirmingDelete(false)}
              className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-850 text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              {language === 'pt' ? 'Não' : 'No'}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono font-bold text-amber-400">
              {point.price.toFixed(2)} €
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsEditing(true)}
                className="p-1 text-slate-500 hover:text-sky-400 hover:bg-sky-500/10 rounded transition-all cursor-pointer"
                title={language === 'pt' ? 'Editar preço' : 'Edit price'}
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setIsConfirmingDelete(true)}
                className="p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded transition-all cursor-pointer"
                title={language === 'pt' ? 'Remover' : 'Remove'}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
