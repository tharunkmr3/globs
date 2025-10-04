import React from 'react';

const Loader = () => {
  return (
    <div className="loader-wrapper">
      <style jsx>{`
        .loader-wrapper {
          display: inline-block;
        }
        
        .loader {
          --cell-size: 32px;
          --cell-spacing: 2px;
          --cells: 5;
          --total-size: calc(var(--cells) * (var(--cell-size) + 2 * var(--cell-spacing)));
          display: flex;
          flex-wrap: wrap;
          width: var(--total-size);
          height: var(--total-size);
        }

        .cell {
          flex: 0 0 var(--cell-size);
          margin: var(--cell-spacing);
          background-color: transparent;
          box-sizing: border-box;
          border-radius: 4px;
          animation: 1.5s ripple ease infinite;
        }

        .cell.d-0 {
          animation-delay: 0ms;
        }

        .cell.d-1 {
          animation-delay: 50ms;
        }

        .cell.d-2 {
          animation-delay: 100ms;
        }

        .cell.d-3 {
          animation-delay: 150ms;
        }

        .cell.d-4 {
          animation-delay: 200ms;
        }

        .cell.d-5 {
          animation-delay: 250ms;
        }

        .cell.d-6 {
          animation-delay: 300ms;
        }

        .cell.d-7 {
          animation-delay: 350ms;
        }

        .cell.d-8 {
          animation-delay: 400ms;
        }

        .cell:nth-child(1) {
          --cell-color: #ffffff;
        }

        .cell:nth-child(2) {
          --cell-color: #e5e5e5;
        }

        .cell:nth-child(3) {
          --cell-color: #d4d4d4;
        }

        .cell:nth-child(4) {
          --cell-color: #c2c2c2;
        }

        .cell:nth-child(5) {
          --cell-color: #b0b0b0;
        }

        .cell:nth-child(6) {
          --cell-color: #e5e5e5;
        }

        .cell:nth-child(7) {
          --cell-color: #d4d4d4;
        }

        .cell:nth-child(8) {
          --cell-color: #c2c2c2;
        }

        .cell:nth-child(9) {
          --cell-color: #b0b0b0;
        }

        .cell:nth-child(10) {
          --cell-color: #9e9e9e;
        }

        .cell:nth-child(11) {
          --cell-color: #d4d4d4;
        }

        .cell:nth-child(12) {
          --cell-color: #c2c2c2;
        }

        .cell:nth-child(13) {
          --cell-color: #b0b0b0;
        }

        .cell:nth-child(14) {
          --cell-color: #9e9e9e;
        }

        .cell:nth-child(15) {
          --cell-color: #8c8c8c;
        }

        .cell:nth-child(16) {
          --cell-color: #c2c2c2;
        }

        .cell:nth-child(17) {
          --cell-color: #b0b0b0;
        }

        .cell:nth-child(18) {
          --cell-color: #9e9e9e;
        }

        .cell:nth-child(19) {
          --cell-color: #8c8c8c;
        }

        .cell:nth-child(20) {
          --cell-color: #7a7a7a;
        }

        .cell:nth-child(21) {
          --cell-color: #b0b0b0;
        }

        .cell:nth-child(22) {
          --cell-color: #9e9e9e;
        }

        .cell:nth-child(23) {
          --cell-color: #8c8c8c;
        }

        .cell:nth-child(24) {
          --cell-color: #7a7a7a;
        }

        .cell:nth-child(25) {
          --cell-color: #686868;
        }

        @keyframes ripple {
          0% {
            background-color: transparent;
          }

          30% {
            background-color: var(--cell-color);
          }

          60% {
            background-color: transparent;
          }

          100% {
            background-color: transparent;
          }
        }
      `}</style>
      <div className="loader">
        <div className="cell d-0" />
        <div className="cell d-1" />
        <div className="cell d-2" />
        <div className="cell d-3" />
        <div className="cell d-4" />
        <div className="cell d-1" />
        <div className="cell d-2" />
        <div className="cell d-3" />
        <div className="cell d-4" />
        <div className="cell d-5" />
        <div className="cell d-2" />
        <div className="cell d-3" />
        <div className="cell d-4" />
        <div className="cell d-5" />
        <div className="cell d-6" />
        <div className="cell d-3" />
        <div className="cell d-4" />
        <div className="cell d-5" />
        <div className="cell d-6" />
        <div className="cell d-7" />
        <div className="cell d-4" />
        <div className="cell d-5" />
        <div className="cell d-6" />
        <div className="cell d-7" />
        <div className="cell d-8" />
      </div>
    </div>
  );
}

export default Loader;
