'use client';

import * as Dialog from '@radix-ui/react-dialog';
import Image from 'next/image';
import { BookOpen, ExternalLink, X } from 'lucide-react';
import { useRef } from 'react';
import { guides, type GuideDefinition } from './guide-data';
import './guide.css';

export function GuideTrigger({ guide }: { guide: GuideDefinition['id'] }) {
  const definition: GuideDefinition = guides[guide];
  const body = useRef<HTMLDivElement>(null);
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button type="button" className="button secondary guide-trigger">
          <BookOpen size={17} aria-hidden="true" />
          Hướng dẫn sử dụng
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          className="dialog-content guide-modal"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            if (body.current) {
              body.current.scrollTop = 0;
              body.current.focus({ preventScroll: true });
            }
          }}
        >
          <header className="guide-header">
            <Dialog.Title className="dialog-title">
              {definition.title}
            </Dialog.Title>
            <Dialog.Description className="muted">
              {definition.subtitle}
            </Dialog.Description>
            <Dialog.Close
              className="icon-button guide-close"
              aria-label="Đóng hướng dẫn"
            >
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
          </header>
          <div
            className="guide-body"
            ref={body}
            tabIndex={0}
            role="region"
            aria-label="Các bước hướng dẫn"
          >
            <ol className="guide-steps">
              {definition.steps.map((step, index) => (
                <li className="guide-step" key={step.id}>
                  <div className="guide-step-heading">
                    <span className="guide-step-number" aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <h2>
                      <span className="sr-only">Bước {index + 1}. </span>
                      {step.title}
                    </h2>
                  </div>
                  <p>{step.description}</p>
                  {step.note && <p className="guide-note">{step.note}</p>}
                  <figure>
                    <a
                      href={step.imageSrc}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Xem ảnh đầy đủ: ${step.title} (mở thẻ mới)`}
                    >
                      <Image
                        src={step.imageSrc}
                        alt={step.imageAlt}
                        width={1920}
                        height={1080}
                        unoptimized
                        loading="lazy"
                      />
                      <span className="guide-image-link">
                        Xem ảnh đầy đủ{' '}
                        <ExternalLink size={13} aria-hidden="true" />
                        <span className="sr-only"> (mở thẻ mới)</span>
                      </span>
                    </a>
                  </figure>
                </li>
              ))}
            </ol>
          </div>
          <footer className="guide-footer">
            <Dialog.Close asChild>
              <button type="button" className="button primary">
                Đã hiểu
              </button>
            </Dialog.Close>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
