import { useEffect, useState } from 'react'
import { Art, icons, arrow, calendar, inf, RecordArt } from './ModeArt'
import { catalog, modeSong, type Track } from './services/gameApi'
import { loadOfflinePack, type OfflineSong } from './offline/offlinePack'
import {
  answerLikeOnline,
  createLocalGame,
  localGameToSession,
  localGiveUp,
  localGuess,
  localRemainingSeconds,
  localSetPaused,
} from './offline/localGame'
import { today, dailyStreak, read, save, current, type Mode, type Round } from './modeState'
import { EndBar } from './components/EndBar'
import { FloatingGameControls } from './components/FloatingGameControls'
import { GameHeader } from './components/GameHeader'
import { GuessInput } from './components/GuessInput'
import { GiveUpDialog } from './components/GiveUpDialog'
import { LyricsGrid } from './components/LyricsGrid'
export type { Mode }

function useDay() {
  const [day, setDay] = useState(today)
  useEffect(() => {
    const check = () => setDay(today())
    const id = setInterval(check, 1000)
    window.addEventListener('focus', check)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', check)
    }
  }, [])
  return day
}

function Streak({ count }: { count: number }) {
  return (
    <div className="daily-streak">
      <span aria-hidden="true">🔥</span>
      {count === 1 ? '1 música completa' : count + ' músicas completas'} em sequência
    </div>
  )
}

export function ModeButtons({ open }: { open: (mode: Mode) => void }) {
  const day = useDay()
  const daily = read('daily')
  const count = dailyStreak(daily, day)
  const subtitle =
    daily?.day === day
      ? current(daily).status === 'active'
        ? 'Continuar desafio'
        : '✓ Ver resultado'
      : 'Uma música por dia'
  return (
    <div className="mode-buttons">
      <button onClick={() => open('daily')}>
        <span className="daily-icon">
          <Art svg={calendar} />
          {count > 0 && <span aria-label={count + ' em sequência'}>🔥 {count}</span>}
        </span>
        Desafio diário<small>{subtitle}</small>
      </button>
      <button onClick={() => open('training')}>
        <Art svg={inf} />
        Treinamento<small>Sem limite de tempo</small>
      </button>
    </div>
  )
}

type Page = 'daily' | 'training' | 'albums' | 'songs' | 'play' | 'summary' | 'review'
const pick = (tracks: Track[]) => tracks[Math.floor(Math.random() * tracks.length)]
export function Modes({ mode, home }: { mode: Mode; home: () => void }) {
  const day = useDay()
  const [round, setRound] = useState(() => {
    const saved = read(mode)
    return saved && (mode === 'training' || saved.day === day) ? current(saved) : null
  })
  const [page, setPage] = useState<Page>(
    mode === 'daily' && round ? (round.status === 'active' ? 'play' : 'summary') : mode,
  )
  const [tracks, setTracks] = useState<Track[]>([])
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [, tick] = useState(0)
  const training = round?.training
  const dateText = new Date((round?.day || day) + 'T12:00Z').toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Bahia',
  })

  function go(to: Page) {
    setPage(to)
    setFilter('')
    setConfirm(false)
    setError('')
    window.scrollTo(0, 0)
  }
  function update(next: Round) {
    try {
      const saved = save(next)
      setRound(saved)
      if (saved.status !== 'active' && page === 'play') {
        // Como no clássico: a letra fica na tela, sem mudar a rolagem.
        setPage('review')
        setConfirm(false)
        setError('')
      } else if (saved.status !== 'active') go(saved.training ? 'review' : 'summary')
      else if (page !== 'play') go('play')
    } catch {
      setError('Não foi possível salvar. Confira o espaço no aparelho.')
    }
  }
  useEffect(() => {
    if (page !== 'play' || !round) return
    const refresh = () => {
      const latest = read(round.training ? 'training' : 'daily')
      if (!latest || latest.id !== round.id) {
        home()
        return
      }
      if (current(latest).status !== 'active') update(latest)
      else if (JSON.stringify(latest) !== JSON.stringify(round)) setRound(latest)
      else tick((n) => n + 1)
    }
    const timer = round.training ? undefined : setInterval(refresh, 1000)
    window.addEventListener('storage', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('storage', refresh)
    }
  }, [page, round])
  async function request(action: () => Promise<void>) {
    setError('')
    setBusy(true)
    try {
      await action()
    } catch {
      setError('Não consegui carregar. Confira a conexão e tente novamente.')
    } finally {
      setBusy(false)
    }
  }
  function start(song: OfflineSong, isTraining = true) {
    const day = today()
    const completedBefore = isTraining ? undefined : dailyStreak(read('daily'), day)
    update({ ...createLocalGame(song), training: isTraining, day, completedBefore })
  }
  function dailyStart() {
    void request(async () => {
      const data = await modeSong()
      if (data.day !== today()) throw Error('date')
      start(data.song, false)
    })
  }
  const [offline] = useState(() => loadOfflinePack()?.songs || [])
  function choose(track: Track) {
    void request(async () => {
      const cached = offline.find((s) => s.songId === track.songId)
      start(cached ?? (await modeSong(track.songId)).song)
    })
  }
  function browse(index: number) {
    void request(async () => {
      let options: Track[]
      let limited = false
      try {
        options = await catalog()
      } catch (e) {
        if (!offline.length) throw e
        options = offline
        limited = true
      }
      if (index === 0) {
        const others = options.filter((t) => t.songId !== round?.song.songId)
        const track = pick(others.length ? others : options)
        start(offline.find((s) => s.songId === track.songId) ?? (await modeSong(track.songId)).song)
      } else {
        setTracks(options)
        go(index === 1 ? 'albums' : 'songs')
        if (limited) setError('Sem conexão com o catálogo. Mostrando músicas salvas.')
      }
    })
  }
  const notice = error && <p role="alert">{error}</p>
  if (round && (page === 'play' || page === 'review')) {
    const s = localGameToSession(round, '')
    const active = round.status === 'active'
    return (
      <main className="game-screen">
        <div className="game-shell">
          <FloatingGameControls>
            <div className="mode-label">{training ? 'Treinamento' : 'Desafio diário'}</div>
            <GameHeader
              found={s.foundWords}
              total={s.totalWords}
              remainingSeconds={localRemainingSeconds(round)}
              progress={(100 * s.foundWords) / s.totalWords}
              active={active}
              training={training}
              paused={s.paused}
              onTogglePause={() => update({ ...round, ...localSetPaused(round, !s.paused) })}
            />
            {active ? (
              <GuessInput
                key={round.id}
                paused={s.paused}
                onGiveUp={() => setConfirm(true)}
                onGuess={async (word) => {
                  const result = localGuess(round, word)
                  if (result.game !== round) update({ ...round, ...result.game })
                  return answerLikeOnline(result.outcome)
                }}
              />
            ) : (
              <EndBar
                status={s.status}
                title={s.finalTitle}
                album={s.finalAlbum}
                loading={busy}
                canReplay={Boolean(training)}
                onReplay={() => start(round.song)}
                nextLabel={training ? undefined : 'RESULTADO'}
                onNext={training ? () => browse(0) : () => go('summary')}
                onHome={home}
              />
            )}
            {active && s.paused && (
              <button className="leave-mode" onClick={home}>
                Salvar e voltar ao início
              </button>
            )}
            {notice}
          </FloatingGameControls>
          <section className="lyrics-panel">
            <LyricsGrid
              totalWords={s.totalWords}
              status={s.status}
              revealed={s.revealed}
              chorusRanges={s.chorusRanges}
              foundPositions={s.foundPositions}
            />
          </section>
          <GiveUpDialog
            open={confirm && active}
            loading={false}
            onCancel={() => setConfirm(false)}
            onConfirm={() => update({ ...round, ...localGiveUp(round) })}
          />
        </div>
      </main>
    )
  }

  const list = page === 'albums' || page === 'songs'
  const found = round?.foundPositions.length || 0
  const total = round?.song.wordCount || 1
  const percent = (100 * found) / total
  const matches = (name: string) => name.toLowerCase().includes(filter.trim().toLowerCase())
  const albums = [...new Set(tracks.map((t) => t.album))].sort().filter(matches)
  const songs = tracks.filter((t) => matches(t.title))
  return (
    <main className="night">
      {Array.from({ length: 47 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 83) % 99) + '%',
            top: ((i * i * 19 + 7 * i + 4) % 101) + '%',
            opacity: 0.16 + (i % 5) * 0.1,
          }}
        />
      ))}
      <nav>
        <button disabled={busy} onClick={list ? () => go('training') : home}>
          <Art svg={arrow} />
          {list ? 'Voltar' : 'Início'}
        </button>
        <em>for Malu</em>
      </nav>
      <section>
        {page === 'daily' && (
          <>
            <label>{dateText}</label>
            <h1>Desafio diário</h1>
            <Streak count={dailyStreak(read('daily'), day)} />
            <RecordArt />
            <h2>Uma música surpresa</h2>
            <p>
              Você tem uma tentativa oficial hoje.
              <br />O tempo começa ao iniciar o desafio.
            </p>
            <button disabled={busy} className="cta" onClick={dailyStart}>
              Começar desafio
            </button>
            <small>Um novo desafio à meia-noite</small>
          </>
        )}
        {page === 'summary' && round && (
          <>
            <label>Desafio diário · {dateText}</label>
            <h1>{round.song.title}</h1>
            <em>{round.song.album}</em>
            <div className="scoreRing" style={{ '--pct': percent + '%' } as React.CSSProperties}>
              {percent.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
              <small>
                {found} de {total} palavras
              </small>
            </div>
            <Streak count={dailyStreak(round, round.day)} />
            <p>
              {found === total
                ? 'Você completou a música!'
                : total - found === 1
                  ? 'Faltou uma palavra.'
                  : 'Faltaram ' + (total - found) + ' palavras.'}
              {round.elapsed != null && (
                <>
                  {' '}
                  · {Math.floor(round.elapsed / 60)}min {round.elapsed % 60}s
                </>
              )}
              <br />
              Treinar preserva o resultado de hoje.
            </p>
            <button className="cta" onClick={() => start(round.song)}>
              Treinar esta música
            </button>
            <button onClick={() => go('review')}>Ver letra completa</button>
          </>
        )}
        {page === 'training' && (
          <>
            <div className="infinity">
              <Art svg={inf} />
            </div>
            <h1>Treinamento</h1>
            <p>Sem cronômetro. Repita quantas vezes quiser.</p>
            {round?.status === 'active' && (
              <button className="cta" onClick={() => go('play')}>
                Continuar treino
              </button>
            )}
            <div className="options">
              {['Música aleatória', 'Escolher álbum', 'Escolher música'].map((name, i) => (
                <button className="row" key={name} disabled={busy} onClick={() => browse(i)}>
                  <Art svg={icons[i]} />
                  <span>
                    {name}
                    <small>
                      {
                        [
                          'Deixe o jogo escolher',
                          'Sorteie uma faixa de uma era',
                          'Pratique uma letra específica',
                        ][i]
                      }
                    </small>
                  </span>
                  <Art svg={arrow} />
                </button>
              ))}
            </div>
            <small>
              {round?.status === 'active'
                ? 'Um novo treino substitui o anterior.'
                : 'Seu progresso fica salvo neste aparelho.'}
            </small>
          </>
        )}
        {list && (
          <>
            <label>Treinamento</label>
            <h1>Escolher {page === 'albums' ? 'álbum' : 'música'}</h1>
            <input
              className="search"
              type="search"
              placeholder={page === 'albums' ? 'Buscar álbum' : 'Buscar pelo título'}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            {page === 'albums'
              ? albums.map((a) => (
                  <button
                    disabled={busy}
                    className="row song"
                    key={a}
                    onClick={() => choose(pick(tracks.filter((t) => t.album === a)))}
                  >
                    <Art svg={icons[1]} />
                    {a}
                    <Art svg={arrow} />
                  </button>
                ))
              : songs.map((t) => (
                  <button disabled={busy} className="row song" key={t.songId} onClick={() => choose(t)}>
                    <Art svg={icons[1]} />
                    <span>
                      {t.title}
                      <small>{t.album}</small>
                    </span>
                    <Art svg={arrow} />
                  </button>
                ))}
            {!(page === 'albums' ? albums : songs).length && <p>Nenhum resultado.</p>}
          </>
        )}
        {busy && <p role="status">Carregando…</p>}
        {notice}
      </section>
    </main>
  )
}
