function senhaForte(senha) {
  return (
    typeof senha === 'string' && senha.length >= 8 && /[a-zA-Z]/.test(senha) && /\d/.test(senha)
  );
}

export { senhaForte };
