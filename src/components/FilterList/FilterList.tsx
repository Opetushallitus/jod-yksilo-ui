import React from 'react';

import { Accordion } from '@jod/design-system';

interface FilterListProps {
  title: string;
  collapsible?: boolean;
  children: React.ReactNode;
  className?: string;
  headingLevel?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  testId?: string;
}

export const FilterList = ({
  title,
  collapsible = false,
  children,
  className = 'bg-bg-gray-2',
  headingLevel,
  testId,
}: FilterListProps) => {
  const TitleTag = headingLevel ?? 'h2';
  const id = React.useId();
  const titleId = `${id}-title`;
  const getTestId = (postfix: string) => (testId ? `${testId}-${postfix}` : undefined);
  return (
    <div className={`rounded-md ${className} px-[20px] py-6`.trim()} data-testid={testId}>
      {collapsible ? (
        <Accordion
          ariaLabel={title}
          testId={getTestId('accordion')}
          title={
            <TitleTag className="text-body-sm-mobile" id={titleId} aria-controls={id} data-testid={getTestId('title')}>
              {title}
            </TitleTag>
          }
        >
          <section className="pt-4" aria-labelledby={titleId} id={id} data-testid={getTestId('content-section')}>
            {children}
          </section>
        </Accordion>
      ) : (
        <>
          <TitleTag className="text-body-sm-mobile hyphens-auto" data-testid={getTestId('title')}>
            {title}
          </TitleTag>
          {children}
        </>
      )}
    </div>
  );
};
