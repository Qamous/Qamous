import React from 'react';
import {beforeAll,describe,expect,it} from 'vitest';
import userEvent from '@testing-library/user-event';
import {MemoryRouter,useLocation} from 'react-router-dom';
import {I18nextProvider} from 'react-i18next';
import {act,render,screen,within,waitFor} from './render';
import {createLanguage} from '../rendering/i18n';
import Header from '../components/Header';

function Path() {const location=useLocation();return <output>{location.pathname+location.search}</output>;}
function mount(language:'en'|'ar'='en'){
  document.cookie='tourCompleted=true; path=/';
  render(<I18nextProvider i18n={createLanguage(language)}><MemoryRouter><Header/><Path/></MemoryRouter></I18nextProvider>);
  return userEvent.setup();
}

describe('dictionary header navigation',()=>{
  beforeAll(()=>{
    // jsdom does not implement the native modal API.
    HTMLDialogElement.prototype.showModal=function(){this.open=true;};
    HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new Event('close'));};
  });
  it('keeps closed navigation out of the keyboard order and restores focus on Escape',async()=>{
    const user=mount(),toggle=screen.getByRole('button',{name:'Menu'});
    expect(screen.queryByRole('navigation',{name:'Menu'})).not.toBeInTheDocument();
    toggle.focus();await act(async()=>{await user.keyboard('{Enter}');});
    const menu=screen.getByRole('navigation',{name:'Menu'});
    expect(within(menu).getByRole('link',{name:'Home'})).toHaveFocus();
    expect(toggle).toHaveAttribute('aria-expanded','true');
    expect(within(menu).getByRole('button',{name:'العربية'})).toBeVisible();
    expect(within(menu).getByRole('button',{name:'Change theme'})).toBeVisible();
    await act(async()=>{await user.keyboard('{Escape}');});
    expect(toggle).toHaveFocus();expect(toggle).toHaveAttribute('aria-expanded','false');
    expect(menu).not.toBeVisible();
    await act(async()=>{await user.keyboard(' ');});
    await act(async()=>{await user.click(within(menu).getByRole('link',{name:'Feeling Lucky'}));});
    await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('/feeling-lucky'));expect(menu).not.toBeVisible();
  });
  it('focuses Arabic search immediately, clears dismissed text and submits an encoded term',async()=>{
    const user=mount('ar'),trigger=screen.getByRole('button',{name:'البحث'});
    trigger.focus();await act(async()=>{await user.keyboard('{Enter}');});
    const dialog=screen.getByRole('dialog',{name:'البحث'}),input=within(dialog).getByRole('textbox');
    expect(input).toHaveFocus();
    await act(async()=>{await user.type(input,'test');});
    await act(async()=>{await user.click(within(dialog).getByRole('button',{name:'إغلاق البحث'}));});
    expect(dialog).not.toHaveAttribute('open');
    await user.click(trigger);expect(input).toHaveValue('');
    await act(async()=>{await user.type(input,'معلش{Enter}');});
    expect(screen.getByRole('status')).toHaveTextContent('/search/'+encodeURIComponent('معلش'));
    expect(dialog).not.toHaveAttribute('open');
  });
});
